const siteQrDialog=document.querySelector('#site-qr-dialog');
const qrTitle=siteQrDialog.querySelector('h2');
const qrImage=siteQrDialog.querySelector('img');
const qrCaption=siteQrDialog.querySelector('p');
const originalTitle=qrTitle.textContent;
const originalCaption=qrCaption.textContent;
for(const button of document.querySelectorAll('#site-qr-button, .carbon-qr')){
 button.addEventListener('click',()=>{
  const carbon=button.classList.contains('carbon-qr');
  qrTitle.textContent=carbon?'掃描開啟植物碳資訊':originalTitle;
  qrImage.src=button.querySelector('img').src;
  qrImage.alt=carbon?'植物碳資訊 QR Code':'大南生態校園網站 QR Code';
  qrCaption.textContent=carbon?'使用手機相機掃描，直接開啟植物碳資訊地圖。':originalCaption;
  siteQrDialog.showModal();
 });
}
siteQrDialog.querySelector('[data-close]').addEventListener('click',()=>siteQrDialog.close());
siteQrDialog.addEventListener('click',event=>{if(event.target===siteQrDialog){const rect=siteQrDialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)siteQrDialog.close();}});
