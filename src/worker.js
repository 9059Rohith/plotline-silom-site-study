import {study} from './model.js';
self.onmessage=({data})=>{const {id,p,front,width,type}=data;try{self.postMessage({id,value:study(p,front,width,type)})}catch{self.postMessage({id,value:{error:'This geometry could not be evaluated. Check corner order and frontage.'}})}};
