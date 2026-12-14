const http=require('http');const fs=require('fs');const path=require('path');const os=require('os');const https=require('https');const{execSync}=require('child_process');
const{createAdminAuth}=require('./lib/admin-auth');
const pubSec=require('./lib/public-security');
const ordersStore=require('./lib/orders-store');
const{provisionClinic,isPortalIntegrationEnabled,getProvisioningMode}=require('./lib/portal-bridge');
// Satış anahtarı portalın Süper Admin → Sistem → Satış ayarından okunur (/api/pricing → salesOpen).
// Kapalıyken deneme/satın alma butonları "Demo talep edin" olur. Portala ulaşılamazsa kapalı sayılır.
var salesState={open:false,at:0};
function refreshSalesState(){
  var base=String(process.env.CLINIC_PORTAL_URL||process.env.PORTAL_URL||'').trim().replace(/\/$/,'');
  if(!base){salesState={open:false,at:Date.now()};return Promise.resolve(false);}
  return new Promise(function(resolve){
    var lib=base.indexOf('https:')===0?https:http;
    var req=lib.get(base+'/api/pricing',{timeout:5000},function(r){
      var d='';r.on('data',function(c){d+=c;});
      r.on('end',function(){
        var open=false;try{open=r.statusCode===200&&JSON.parse(d).salesOpen===true;}catch(_){}
        salesState={open:open,at:Date.now()};resolve(open);
      });
    });
    req.on('timeout',function(){req.destroy();});
    req.on('error',function(){salesState={open:false,at:Date.now()};resolve(false);});
  });
}
function salesOpen(){return salesState.open;}
function freshSalesOpen(){return Date.now()-salesState.at<60000?Promise.resolve(salesState.open):refreshSalesState();}
refreshSalesState();
setInterval(refreshSalesState,60000).unref();
const{getPlatformSyncInfo}=require('./lib/platform-sync');
const{fetchPortalPlatformInfo}=require('./lib/portal-release');
(function loadEnvFile(){
  var envPath=path.join(__dirname,'.env');
  if(!fs.existsSync(envPath))return;
  fs.readFileSync(envPath,'utf8').split('\n').forEach(function(line){
    var m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)?\s*$/);
    if(!m||process.env[m[1]])return;
    var val=(m[2]||'').trim();
    if((val.charAt(0)==='"'&&val.charAt(val.length-1)==='"')||(val.charAt(0)==="'"&&val.charAt(val.length-1)==="'"))val=val.slice(1,-1);
    process.env[m[1]]=val;
  });
})();
const PORT=process.env.PORT||8080;
const ADMIN_KEY=process.env.ADMIN_KEY||'admin123';
const GITHUB_TOKEN=process.env.GITHUB_TOKEN||'';
const GITHUB_REPO='avciavcig/clinipipes-landing';
const GITHUB_BRANCH='main';
const PAGES={'/':'index.html','/hakkimizda':'hakkimizda.html','/hakkimizda.html':'hakkimizda.html','/gizlilik':'gizlilik.html','/gizlilik.html':'gizlilik.html','/veri-rolu':'veri-rolu.html','/veri-rolu.html':'veri-rolu.html','/cerez-politikasi':'cerez-politikasi.html','/cerez-politikasi.html':'cerez-politikasi.html','/teslimat':'teslimat.html','/teslimat.html':'teslimat.html','/mesafeli-satis':'mesafeli-satis.html','/mesafeli-satis.html':'mesafeli-satis.html','/on-bilgilendirme':'on-bilgilendirme.html','/on-bilgilendirme.html':'on-bilgilendirme.html','/sss':'sss.html','/sss.html':'sss.html','/kullanim-kosullari':'kullanim-kosullari.html','/kullanim-kosullari.html':'kullanim-kosullari.html','/etk':'etk.html','/etk.html':'etk.html'};
const LEGAL_PAGES=['hakkimizda.html','gizlilik.html','veri-rolu.html','cerez-politikasi.html','teslimat.html','mesafeli-satis.html','on-bilgilendirme.html','sss.html','kullanim-kosullari.html','etk.html'];
const DATA_DIR=process.env.ADMIN_DATA_DIR||process.env.RAILWAY_VOLUME_MOUNT_PATH||__dirname;
const LOCAL_ADMIN=path.join(DATA_DIR,'admin_local.json');
const auth=createAdminAuth(LOCAL_ADMIN,ADMIN_KEY);

function jsonRes(res,status,data,req,admin){
  auth.setSecurityHeaders(res,{admin:!!admin});
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
function htmlRes(res,status,html,req,admin){
  auth.setSecurityHeaders(res,{admin:!!admin});
  res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});
  res.end(html);
}


/* Müşteri yorumları: yalnızca admin panelinden yönetilir (herkese açık form yok).
   Yayın için 'consent' (gerçek müşteri + yayın izni) zorunludur; metinler düz metin olarak saklanır. */







// Load analytics from GitHub on startup

http.createServer(function(req,res){
  const url=req.url.split('?')[0];
  const qs=new URLSearchParams(req.url.includes('?')?req.url.split('?')[1]:'');


  if(/^\/(\.env|\.git|wp-admin|wp-login|phpmyadmin|\.well-known\/acme)/.test(url)||url.indexOf('..')>=0){
    auth.setSecurityHeaders(res);
    res.writeHead(404);res.end('Not found');return;
  }

  if(url==='/api/sales-status'&&req.method==='GET'){
    auth.setSecurityHeaders(res);
    return freshSalesOpen().then(function(open){jsonRes(res,200,{open:open},req,false);});
  }
  if(url==='/api/checkout-token'&&req.method==='GET'){
    auth.setSecurityHeaders(res);
    var token=pubSec.createCheckoutToken();
    var iyzicoEnabled=process.env.IYZICO_ENABLED==='true';
    return jsonRes(res,200,{token:token,expiresIn:1800,provisioningMode:getProvisioningMode(),iyzicoEnabled:iyzicoEnabled},req,false);
  }
  if(url==='/api/iyzico-start'&&req.method==='POST'){
    if(!salesOpen()){auth.setSecurityHeaders(res);return jsonRes(res,503,{ok:false,error:'sales_closed'},req,false);}
    return auth.readBody(req,function(err,body){
      if(err){return jsonRes(res,413,{ok:false,error:'payload_too_large'},req,false);}
      var ip=pubSec.getClientIp(req);
      var allowed=pubSec.checkCheckoutAllowed(ip);
      if(!allowed.ok){return jsonRes(res,429,{ok:false,error:'rate_limited',retryAfter:allowed.retryAfter},req,false);}
      try{
        var data=JSON.parse(body||'{}');
        if(data.website){return jsonRes(res,200,{ok:true},req,false);}
        if(!pubSec.consumeCheckoutToken(data.checkoutToken)){
          return jsonRes(res,403,{ok:false,error:'invalid_checkout_token'},req,false);
        }
        var portalBase=(process.env.CLINIC_PORTAL_URL||'').replace(/\/$/,'');
        if(!portalBase){return jsonRes(res,503,{ok:false,error:'portal_not_configured'},req,false);}
        var integration=require('./lib/integration-auth');
        var payload={
          orderId:data.orderId||('ord_'+require('crypto').randomBytes(12).toString('hex')),
          clinicName:pubSec.sanitizeText(data.clinicName,120),
          ownerEmail:pubSec.sanitizeEmail(data.ownerEmail),
          ownerName:pubSec.sanitizeText(data.ownerName||data.clinicName,120),
          phone:pubSec.sanitizeText(data.phone,32),
          plan:(data.items&&data.items.indexOf('trial')>=0)?'trial':(data.items&&data.items.indexOf('pro')>=0)?'pro':(data.plan==='trial')?'trial':(data.plan==='pro')?'pro':'starter',
          period:data.period==='yearly'?'yearly':'monthly',
          items:Array.isArray(data.items)?data.items.slice(0,5):[],
          consents:data.consents||{}
        };
        if(!payload.clinicName||!payload.ownerEmail){
          return jsonRes(res,400,{ok:false,error:'invalid_order'},req,false);
        }
        var headers=integration.buildSignedHeaders(payload);
        var httpsLib=require('https'),httpLib=require('http');
        var urlParsed=require('url').parse(portalBase+'/internal/webhooks/clinipipes/iyzico-start');
        var rawBody=JSON.stringify(payload);
        var lib2=urlParsed.protocol==='https:'?httpsLib:httpLib;
        var preq=lib2.request({
          hostname:urlParsed.hostname,port:urlParsed.port||(urlParsed.protocol==='https:'?443:80),
          path:urlParsed.path,method:'POST',
          headers:Object.assign({'Content-Length':Buffer.byteLength(rawBody)},headers),
          timeout:20000
        },function(pres){
          var d='';
          pres.on('data',function(c){d+=c;});
          pres.on('end',function(){
            try{
              auth.setSecurityHeaders(res);
              res.writeHead(pres.statusCode,{'Content-Type':'application/json; charset=utf-8'});
              res.end(d);
            }catch(e){jsonRes(res,502,{ok:false,error:'portal_response_invalid'},req,false);}
          });
        });
        preq.on('error',function(){jsonRes(res,502,{ok:false,error:'portal_unreachable'},req,false);});
        preq.on('timeout',function(){preq.destroy();jsonRes(res,504,{ok:false,error:'portal_timeout'},req,false);});
        preq.write(rawBody);
        preq.end();
      }catch(e){return jsonRes(res,400,{ok:false,error:'bad_request'},req,false);}
    });
  }
  if(url==='/api/checkout'&&req.method==='POST'){
    if(!salesOpen()){auth.setSecurityHeaders(res);return jsonRes(res,503,{ok:false,error:'sales_closed'},req,false);}
    return auth.readBody(req,function(err,body){
      if(err){return jsonRes(res,413,{ok:false,error:'payload_too_large'},req,false);}
      var ip=pubSec.getClientIp(req);
      var allowed=pubSec.checkCheckoutAllowed(ip);
      if(!allowed.ok){return jsonRes(res,429,{ok:false,error:'rate_limited',retryAfter:allowed.retryAfter},req,false);}
      try{
        var data=JSON.parse(body||'{}');
        if(data.website){return jsonRes(res,200,{ok:true},req,false);}
        if(!pubSec.consumeCheckoutToken(data.checkoutToken)){
          return jsonRes(res,403,{ok:false,error:'invalid_checkout_token'},req,false);
        }
        var clinicName=pubSec.sanitizeText(data.clinicName,120);
        var ownerEmail=pubSec.sanitizeEmail(data.ownerEmail);
        var phone=pubSec.sanitizeText(data.phone,32);
        var slug=pubSec.sanitizeSlug(data.slug||clinicName);
        var items=Array.isArray(data.items)?data.items.slice(0,5):[];
        var period=data.period==='yearly'?'yearly':'monthly';
        if(!clinicName||!ownerEmail||!items.length){
          return jsonRes(res,400,{ok:false,error:'invalid_order'},req,false);
        }
        var plan='starter';
        items.forEach(function(it){if(it==='pro')plan='pro';if(it==='trial')plan='trial';});if(data.plan==='trial')plan='trial';
        var orderId='ord_'+require('crypto').randomBytes(12).toString('hex');
        var order={
          orderId:orderId,
          clinicName:clinicName,
          slug:slug,
          ownerEmail:ownerEmail,
          phone:phone,
          plan:plan,
          period:period,
          items:items,
          consents:{preInfo:!!data.consents&&!!data.consents.preInfo,agree:!!data.consents&&!!data.consents.agree,terms:!!data.consents&&!!data.consents.terms,digital:!!data.consents&&!!data.consents.digital,kvkk:!!data.consents&&!!data.consents.kvkk},
          active:true,
          status:'pending_payment',
          createdAt:new Date().toISOString(),
          sourceIp:ip
        };
        if(!order.consents.preInfo||!order.consents.agree||!order.consents.terms||!order.consents.digital||!order.consents.kvkk){
          return jsonRes(res,400,{ok:false,error:'consents_required'},req,false);
        }
        try{ordersStore.saveOrder(order);}catch(saveErr){
          return jsonRes(res,500,{ok:false,error:'order_save_failed'},req,false);
        }
        console.log('[order] '+orderId+' '+clinicName+' <'+ownerEmail+'> plan='+plan+' ('+getProvisioningMode()+')');
        if(getProvisioningMode()==='manual'){
          return jsonRes(res,200,{ok:true,mode:'manual',orderId:orderId,message:'Sipariş alındı. Ödeme bağlantısı e-posta ile iletilecek.'},req,false);
        }
        return provisionClinic(order).then(function(pr){
          if(pr.skipped){
            return jsonRes(res,200,{ok:true,mode:'manual',orderId:orderId,message:'Sipariş alındı. Ödeme onayı sonrası hesabınız açılacak.'},req,false);
          }
          if(!pr.ok){return jsonRes(res,502,{ok:false,error:pr.error||'provision_failed',orderId:orderId},req,false);}
          return jsonRes(res,200,{ok:true,mode:'provisioned',orderId:orderId,clinicId:pr.clinicId,slug:pr.slug,mailSent:pr.mailSent},req,false);
        });
      }catch(e){return jsonRes(res,400,{ok:false,error:'bad_request'},req,false);}
    });
  }

  if(url==='/content.json'){
    try{const d=fs.readFileSync(path.join(__dirname,'content.json'));auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache'});res.end(d);}
    catch(e){auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json'});res.end('{}');}return;
  }
  if(url==='/legal-seller.json'){
    try{const d=fs.readFileSync(path.join(__dirname,'legal-seller.json'));auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache'});res.end(d);}
    catch(e){auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json'});res.end('{}');}return;
  }
  if(url==='/demo-data.json'){
    try{const d=fs.readFileSync(path.join(__dirname,'demo-data.json'));auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-cache'});res.end(d);}
    catch(e){auth.setSecurityHeaders(res);res.writeHead(200,{'Content-Type':'application/json'});res.end('{}');}return;
  }
  if(url==='/lib/pricing-config.js'){
    try{const d=fs.readFileSync(path.join(__dirname,'lib/pricing-config.js'));res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'});res.end(d);}
    catch(e){res.writeHead(404);res.end('');}return;
  }
  if(url==='/cart.js'){
    try{const d=fs.readFileSync(path.join(__dirname,'cart.js'));res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'});res.end(d);}
    catch(e){res.writeHead(404);res.end('');}return;
  }
  if(url.indexOf('/demo/')===0){
    const rel=url.replace(/^\/demo\//,'').split('?')[0].replace(/^\/+/,'');
    if(!rel||rel.indexOf('..')>=0){res.writeHead(403);res.end('');return;}
    const fp=path.join(__dirname,'demo',rel);
    const ext=path.extname(fp).toLowerCase();
    const ct={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[ext];
    if(!ct){res.writeHead(403);res.end('');return;}
    fs.readFile(fp,function(err,data){
      if(err){res.writeHead(404);res.end('');return;}
      res.writeHead(200,{'Content-Type':ct,'Cache-Control':'public, max-age=3600'});res.end(data);
    });return;
  }
  const file=PAGES[url]||null;
  if(!file){auth.setSecurityHeaders(res);res.writeHead(404);res.end('Not found');return;}
  fs.readFile(path.join(__dirname,file),function(err,data){
    if(err){auth.setSecurityHeaders(res);res.writeHead(404);res.end('Not found');return;}
    if(LEGAL_PAGES.includes(file)||file==='index.html'){
      import('./lib/legal-seller.mjs').then(function(mod){
        try{
          var S=mod.loadLegalSeller(__dirname);
          var raw=data.toString('utf8');
          var html=file==='index.html'?mod.applyIndexContact(raw,S):mod.applyLegalHtml(raw,S);
          htmlRes(res,200,html,req,false);
        }catch(e){
          htmlRes(res,200,data,req,false);
        }
      }).catch(function(){
        htmlRes(res,200,data,req,false);
      });
      return;
    }
    htmlRes(res,200,data,req,false);
  });
}).listen(PORT,function(){
  console.log('Port: '+PORT);
  // Graceful shutdown — Railway SIGTERM gönderir
  function shutdown(sig){
    console.log('[shutdown] '+sig);
    process.exit(0);
  }
  process.on('SIGTERM',function(){shutdown('SIGTERM');});
  process.on('SIGINT',function(){shutdown('SIGINT');});
  var provMode=getProvisioningMode();
  if(provMode==='auto'){
    console.log('[deploy] Başvuru modu: otomatik — checkout sonrası portal provisioning');
  }else if(isPortalIntegrationEnabled()){
    console.log('[deploy] Başvuru modu: manuel — ENABLE_PORTAL_INTEGRATION açık ama secret/URL eksik');
  }else{
    console.log('[deploy] Mod: landing-only — portal entegrasyonu kapalı');
    console.log('[deploy] Siparişler orders/ klasörüne kaydedilir');
  }
});