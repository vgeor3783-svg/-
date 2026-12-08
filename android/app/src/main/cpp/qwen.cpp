#include <jni.h>
#include "llama.h"
#include <atomic>
#include <algorithm>
#include <memory>
#include <mutex>
#include <string>
#include <vector>
#include <thread>
#include <chrono>

// Stop as soon as the root JSON object closes, respecting quoted strings.
static bool complete_json(const std::string &s){
    int depth=0; bool quoted=false,escaped=false,started=false;
    for(char c:s){
        if(!started){if(c=='{'){started=true;depth=1;}else if(c!=' '&&c!='\n'&&c!='\r'&&c!='\t')return false;continue;}
        if(quoted){if(escaped)escaped=false;else if(c=='\\')escaped=true;else if(c=='"')quoted=false;continue;}
        if(c=='"')quoted=true;else if(c=='{'||c=='[')++depth;else if(c=='}'||c==']'){if(--depth==0)return true;}
    }return false;
}

static std::atomic<bool> cancelled{false};
static std::mutex mutex;
static llama_model *model=nullptr; // retained for process lifetime
static bool initialized=false;
extern "C" JNIEXPORT void JNICALL Java_ru_neopozdai_test_LocalQwen_resetCancel(JNIEnv*,jclass){cancelled=false;}
extern "C" JNIEXPORT void JNICALL Java_ru_neopozdai_test_LocalQwen_cancelNative(JNIEnv*,jclass){cancelled=true;}
extern "C" JNIEXPORT jbyteArray JNICALL Java_ru_neopozdai_test_LocalQwen_infer(JNIEnv *env,jobject self,jstring path,jbyteArray input){
    std::lock_guard<std::mutex> guard(mutex);
    try {
        if(cancelled || !path || !input)return nullptr;
        jclass cls=env->GetObjectClass(self);
        jmethodID callback=env->GetMethodID(cls,"progressNative","(Ljava/lang/String;II)V");
        env->DeleteLocalRef(cls);
        if(!callback){env->ExceptionClear();return nullptr;}
        auto progress=[&](const char* stage,int done,int total){jstring value=env->NewStringUTF(stage);if(!value)return;env->CallVoidMethod(self,callback,value,done,total);env->DeleteLocalRef(value);if(env->ExceptionCheck())env->ExceptionClear();};
        progress("load",0,0);
        if(!initialized){llama_backend_init();initialized=true;}
        if(!model){
            const char *p=env->GetStringUTFChars(path,nullptr);if(!p)return nullptr;
            std::string file(p);env->ReleaseStringUTFChars(path,p);
            auto mp=llama_model_default_params();mp.n_gpu_layers=0;mp.use_mmap=true;
            model=llama_model_load_from_file(file.c_str(),mp);
            if(!model)return nullptr;
        }
        if(cancelled)return nullptr;
        const int size=env->GetArrayLength(input);
        if(size<=0 || size>65536)return nullptr;
        std::string user(size,'\0');
        env->GetByteArrayRegion(input,0,size,reinterpret_cast<jbyte*>(&user[0]));
        if(env->ExceptionCheck())return nullptr;
        // Qwen3 ChatML hard-disable thinking using empty think block.
        std::string prompt="<|im_start|>system\nТы локальный помощник НеОпоздай. Возвращай только JSON по схеме из запроса.<|im_end|>\n<|im_start|>user\n"+user+"\n/no_think<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n";
        auto vocab=llama_model_get_vocab(model);
        int n=-llama_tokenize(vocab,prompt.c_str(),prompt.size(),nullptr,0,false,true);
        if(n<=0 || n>3200)return nullptr;
        const int max_output=std::min(384,4096-n);
        std::vector<llama_token> tokens(n);
        if(llama_tokenize(vocab,prompt.c_str(),prompt.size(),tokens.data(),n,false,true)!=n)return nullptr;
        auto cp=llama_context_default_params();
        const unsigned hw=std::thread::hardware_concurrency();
        cp.n_ctx=std::max(1024,((n+max_output+255)/256)*256);cp.n_batch=256;cp.n_ubatch=128;
        cp.n_threads=hw>=4?4:std::max(1u,hw);cp.n_threads_batch=hw>=6?6:cp.n_threads;
        std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(model,cp),llama_free);
        if(!ctx)return nullptr;
        auto sp=llama_sampler_chain_default_params();
        std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(sp),llama_sampler_free);
        if(!sampler)return nullptr;
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_greedy());
        progress("prompt",0,n);
        for(int pos=0;pos<n;pos+=256){
            if(cancelled || llama_decode(ctx.get(),llama_batch_get_one(tokens.data()+pos,std::min(256,n-pos)))!=0)return nullptr;
            progress("prompt",std::min(pos+256,n),n);
        }
        std::string result;
        progress("generate",0,max_output);
        for(int i=0;i<max_output && !cancelled;i++){
            llama_token t=llama_sampler_sample(sampler.get(),ctx.get(),-1);
            if(llama_vocab_is_eog(vocab,t))break;
            char small[256];
            int k=llama_token_to_piece(vocab,t,small,sizeof(small),0,false);
            if(k<0){
                std::vector<char> large(-k);
                k=llama_token_to_piece(vocab,t,large.data(),large.size(),0,false);
                if(k<0)return nullptr;
                result.append(large.data(),k);
            }else result.append(small,k);
            if((i+1)%12==0)progress("generate",i+1,max_output);
            if(complete_json(result))break;
            if(llama_decode(ctx.get(),llama_batch_get_one(&t,1))!=0)return nullptr;
        }
        if(cancelled || result.empty())return nullptr;
        jbyteArray out=env->NewByteArray(result.size());
        if(out)env->SetByteArrayRegion(out,0,result.size(),reinterpret_cast<const jbyte*>(result.data()));
        return out;
    }catch(...){return nullptr;}
}
