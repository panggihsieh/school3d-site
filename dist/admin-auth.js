import {adminEmail} from './firebase-config.js';
export function isAuthorizedAdmin(user){
 return !!user&&user.email===adminEmail&&user.emailVerified===true&&Array.isArray(user.providerData)&&user.providerData.some(provider=>provider.providerId==='google.com');
}

export function isAtlasAdmin(claims){
 const provider=claims?.firebase?.sign_in_provider;
 return claims?.email===adminEmail && claims.email_verified===true &&
  (provider==='google.com'||(provider==='custom'&&claims.schooliam==='school3d-admin'));
}
