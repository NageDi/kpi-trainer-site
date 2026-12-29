// Decode shared WebP or compact JPEG groups only when video extraction fails.
'use strict';
onmessage=async({data:{id,blob}})=>{
 let bitmap;
 try{
  bitmap=await createImageBitmap(blob);
  postMessage({id,bitmap},[bitmap])
 }catch{
  bitmap?.close();postMessage({id})
 }
};
