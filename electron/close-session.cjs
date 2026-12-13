// Repeated close events (Alt+F4, taskbar, app.quit) share one decision.
module.exports=function closeSession({save,ask,quit}){
  let busy=false,allowed=false;
  const request=async event=>{
    if(allowed)return;
    event?.preventDefault();
    if(busy)return;
    busy=true;
    try{
      while(!await save()){
        const choice=await ask();
        if(choice===0)continue;
        if(choice!==2)return;
        break;
      }
      allowed=true;
      quit();
    }finally{busy=false;}
  };
  return request;
};
