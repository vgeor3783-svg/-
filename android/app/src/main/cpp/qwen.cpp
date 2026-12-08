#include <jni.h>
#include "llama.h"
#include <atomic>
#include <algorithm>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

static std::atomic<bool> cancelled{false};
static std::mutex mutex;
static llama_model *model=nullptr; // retained for process lifetime
static bool initialized=false;
extern "C" JNIEXPORT void JNICALL Java_ru_neopozdai_test_LocalQwen_resetCancel(JNIEnv*,jclass){cancelled=false;}
extern "C" JNIEXPORT void JNICALL Java_ru_neopozdai_test_LocalQwen_cancelNative(JNIEnv*,jclass){cancelled=true;}
extern "C" JNIEXPORT jbyteArray JNICALL Java_ru_neopozdai_test_LocalQwen_infer(JNIEnv *env,jclass,jstring path,jbyteArray input){
    std::lock_guard<std::mutex> guard(mutex);
    try {
        if(cancelled || !path || !input)return nullptr;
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
        std::vector<llama_token> tokens(n);
        if(llama_tokenize(vocab,prompt.c_str(),prompt.size(),tokens.data(),n,false,true)!=n)return nullptr;
        auto cp=llama_context_default_params();
        cp.n_ctx=4096;cp.n_batch=256;cp.n_ubatch=128;cp.n_threads=4;cp.n_threads_batch=4;
        std::unique_ptr<llama_context,decltype(&llama_free)> ctx(llama_init_from_model(model,cp),llama_free);
        if(!ctx)return nullptr;
        auto sp=llama_sampler_chain_default_params();
        std::unique_ptr<llama_sampler,decltype(&llama_sampler_free)> sampler(llama_sampler_chain_init(sp),llama_sampler_free);
        if(!sampler)return nullptr;
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_greedy());
        for(int pos=0;pos<n;pos+=256){
            if(cancelled || llama_decode(ctx.get(),llama_batch_get_one(tokens.data()+pos,std::min(256,n-pos)))!=0)return nullptr;
        }
        std::string result;
        for(int i=0;i<768 && !cancelled;i++){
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
            if(llama_decode(ctx.get(),llama_batch_get_one(&t,1))!=0)return nullptr;
        }
        if(cancelled || result.empty())return nullptr;
        jbyteArray out=env->NewByteArray(result.size());
        if(out)env->SetByteArrayRegion(out,0,result.size(),reinterpret_cast<const jbyte*>(result.data()));
        return out;
    }catch(...){return nullptr;}
}
