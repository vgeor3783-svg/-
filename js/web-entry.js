(function(){'use strict';
 var root=document.getElementById('web-landing'), input=document.getElementById('import-file');
 function openApp(importFile){document.body.classList.remove('web-landing-active');root.hidden=true;try{var u=new URL(location.href);u.searchParams.set('app','1');history.replaceState(null,'',u.pathname+u.search);}catch(e){}window.scrollTo(0,0);if(importFile)input.click();}
 if(new URLSearchParams(location.search).get('app')==='1')openApp(false);
 root.addEventListener('click',function(e){var b=e.target.closest('[data-web-start],[data-web-import]');if(!b)return;openApp(b.hasAttribute('data-web-import'));});
 var drop=document.getElementById('web-drop');drop.addEventListener('dragover',function(e){e.preventDefault();drop.classList.add('drag');});drop.addEventListener('dragleave',function(){drop.classList.remove('drag');});drop.addEventListener('drop',function(e){e.preventDefault();drop.classList.remove('drag');if(!e.dataTransfer||e.dataTransfer.files.length!==1){openApp(false);return;}openApp(false);try{input.files=e.dataTransfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));}catch(err){input.click();}});
})();