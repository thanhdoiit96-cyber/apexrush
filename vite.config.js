import {defineConfig,loadEnv} from 'vite'

export function gameProxy(target){
 return {'^/apex-api$':{target,changeOrigin:true,rewrite:()=>'/browser'}}
}
export default defineConfig(({mode})=>{
 const target=loadEnv(mode,process.cwd()).VITE_APEX_API_URL
 return {
  server:target?{proxy:gameProxy(target)}:{}
 }
})
