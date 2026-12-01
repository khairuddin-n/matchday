// Buat kunci VAPID: node vapid.mjs
import { newVapidKeys } from './src/webpush.js';
const k = await newVapidKeys();
console.log('VAPID_PUBLIC  =', k.publicKey);
console.log('VAPID_PRIVATE =', k.privateJwk);
