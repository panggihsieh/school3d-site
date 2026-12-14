import test from 'node:test';
import assert from 'node:assert/strict';
import {isAuthorizedAdmin,isAtlasAdmin} from '../dist/admin-auth.js';
const admin={email:'teacher.hsieh@gmail.com',emailVerified:true,providerData:[{providerId:'google.com'}]};
test('only the verified designated Google administrator is accepted',()=>{
 assert.equal(isAuthorizedAdmin(admin),true);
 for(const user of [null,{}, {...admin,email:'other@gmail.com'},{...admin,emailVerified:false},{...admin,providerData:[]},{...admin,providerData:[{providerId:'password'}]}])assert.equal(isAuthorizedAdmin(user),false);
});

test('atlas entry follows verified Google and SchoolIAM admin claims',()=>{
 const google={email:admin.email,email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const school={...google,firebase:{sign_in_provider:'custom'},schooliam:'school3d-admin'};
 for(const claims of [google,school])assert.equal(isAtlasAdmin(claims),true);
 for(const claims of [null,{}, {...google,email_verified:false},{...google,email:'other@example.org'},{...school,schooliam:'teacher'}])assert.equal(isAtlasAdmin(claims),false);
});
