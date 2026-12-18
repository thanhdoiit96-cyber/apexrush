import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'

const derive=(password,salt)=>scryptSync(password,salt,32,{N:16384,r:8,p:5})
export function passwordHash(password){
 const salt=randomBytes(16).toString('hex')
 return 's1:'+salt+':'+derive(password,salt).toString('hex')
}
export function checkPassword(password,credential){
 const [version,salt,key]=credential.split(':')
 return version==='s1'&&timingSafeEqual(derive(password,salt),Buffer.from(key,'hex'))
}
