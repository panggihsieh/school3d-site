export function expertHelpTitle(caseInfo){
 return '【校樹辨識求救】大南國小 '+(caseInfo?.label||'校樹');
}
export function expertHelpMessage(caseInfo,url){
 if(!url)throw Error('請先產生專家連結');
 return expertHelpTitle(caseInfo)+'\n請協助確認樹種，並提供辨識依據與補拍需求。\n影片與老師確認照片請見以下連結（連結有效期間內可回覆）：\n'+url;
}
