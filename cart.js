var lang = 'tr', period = 'monthly', BUNDLE = 20, introductoryVisible = false, checkoutToken = '', contactEmail = '', provisioningMode = 'manual', iyzicoEnabled = false, buyNowMode = false, trialMode = false;
var pricingState = null;
var PRICES = {
  starter: { monthly: 45, yearly: 450, recurring: true, tr: 'Başlangıç Planı', en: 'Starter Plan' },
  pro: { monthly: 79, yearly: 790, recurring: true, tr: 'Professional Plan', en: 'Professional Plan' },
  setup: { oneoff: 99, recurring: false, tr: 'Kurulum Hizmeti', en: 'Setup Service' }
};
var cart = { starter: false, pro: false, setup: false };

function t(tr, en) { return lang === 'en' ? en : tr; }
function eur(n) { return '$' + n; }

function toggleLang() {
  lang = lang === 'tr' ? 'en' : 'tr';
  document.documentElement.lang = lang;
  document.querySelector('.lang-btn').textContent = lang === 'tr' ? 'EN' : 'TR';
  document.querySelectorAll('[data-tr]').forEach(function (el) {
    var txt = el.getAttribute('data-' + lang);
    if (!txt) return;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.placeholder = txt;
    else if (el.classList.contains('section-h') || el.tagName === 'H1') el.innerHTML = txt;
    else el.textContent = txt;
  });
  renderCart();
  loadPrices();
  updateCheckoutFlowHint();
  if (contactEmail) applyContactEmail(contactEmail);
}

function toggleFaq(q) {
  var item = q.parentElement;
  var wasOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item.open').forEach(function (i) { i.classList.remove('open'); });
  if (!wasOpen) item.classList.add('open');
}

function setTab(tab) {
  document.querySelectorAll('.demo-tab').forEach(function (t) { t.classList.remove('on'); });
  tab.classList.add('on');
  var key = tab.getAttribute('data-demo');
  document.querySelectorAll('.demo-panel').forEach(function (p) {
    p.classList.toggle('on', p.getAttribute('data-demo') === key);
  });
  var scroll = document.querySelector('.demo-scroll');
  if (scroll) scroll.scrollTop = 0;
}

function addToCart(key) {
  if (key === 'starter') cart.pro = false;
  if (key === 'pro') cart.starter = false;
  cart[key] = true;
  trialMode = false;
  renderCart();
  openCart();
}

// Satış anahtarı (sunucu /api/sales-status). Varsayılan kapalı: butonlar "Demo talep edin" olur.
var salesIsOpen = false;
function applySalesMode() {
  // data-sales="open"/"closed" bölümleri (deneme kutusu, SSS, notlar) CSS ile gösterilir/gizlenir
  document.body.classList.toggle('sales-open', salesIsOpen);
  var meta = document.querySelector('meta[name="description"]');
  if (meta) {
    if (!meta.hasAttribute('data-base')) meta.setAttribute('data-base', meta.getAttribute('content') || '');
    var base = meta.getAttribute('data-base');
    meta.setAttribute('content', salesIsOpen ? base + ' 14 gün ücretsiz.' : base);
  }
  document.querySelectorAll('[onclick="startTrial()"]').forEach(function (btn) {
    if (!btn.hasAttribute('data-sale-tr')) {
      btn.setAttribute('data-sale-tr', btn.getAttribute('data-tr') || btn.textContent);
      btn.setAttribute('data-sale-en', btn.getAttribute('data-en') || btn.textContent);
    }
    var tr = salesIsOpen ? btn.getAttribute('data-sale-tr') : 'Demo talep edin';
    var en = salesIsOpen ? btn.getAttribute('data-sale-en') : 'Request a demo';
    btn.setAttribute('data-tr', tr);
    btn.setAttribute('data-en', en);
    btn.textContent = t(tr, en);
  });
}
function requestDemo() {
  var el = document.querySelector('[data-contact-mail]');
  if (el && typeof openContactMail === 'function') openContactMail(null, el);
}
applySalesMode();
fetch('/api/sales-status').then(function (r) { return r.json(); }).then(function (d) {
  salesIsOpen = !!(d && d.open);
  applySalesMode();
}).catch(function () {});

function startTrial() {
  if (!salesIsOpen) { requestDemo(); return; }
  cart.starter = false;
  cart.pro = true;
  cart.setup = false;
  trialMode = true;
  renderCart();
  openCheckout();
}

function removeFromCart(key) {
  cart[key] = false;
  renderCart();
}

function setPeriod(p) {
  period = p;
  document.getElementById('perMonthly').classList.toggle('active', p === 'monthly');
  document.getElementById('perYearly').classList.toggle('active', p === 'yearly');
  renderCart();
}

function openCart() {
  document.getElementById('cartOverlay').classList.add('open');
  document.getElementById('cartPanel').classList.add('open');
}

function closeCart() {
  document.getElementById('cartOverlay').classList.remove('open');
  document.getElementById('cartPanel').classList.remove('open');
}

function lineFor(key) {
  var p = PRICES[key];
  if (key === 'setup') return { name: t(p.tr, p.en), price: p.oneoff, sub: t('tek seferlik', 'one-time') };
  var amt = period === 'yearly' ? p.yearly : p.monthly;
  return { name: t(p.tr, p.en), price: amt, sub: eur(amt) + (period === 'yearly' ? t('/yıl', '/yr') : t('/ay', '/mo')) };
}

function renderCart() {
  var cc = document.getElementById('cartCount');
  if (!cc) return;
  var keys = Object.keys(cart).filter(function (k) { return cart[k]; });
  cc.textContent = keys.length;
  var itemsEl = document.getElementById('cartItems');
  var footEl = document.getElementById('cartFoot');
  if (!keys.length) {
    itemsEl.innerHTML = '<div class="cart-empty">' + t('Sepetiniz boş.', 'Your cart is empty.') + '</div>';
    footEl.innerHTML = '';
    return;
  }
  var rows = '', subtotal = 0;
  keys.forEach(function (k) {
    var L = lineFor(k);
    subtotal += L.price;
    rows += '<div class="cart-item"><div><div class="cart-item-name">' + L.name + '</div><div class="cart-item-sub">' + L.sub + '</div></div>'
      + '<div style="display:flex;gap:.5rem;align-items:flex-start"><span class="cart-item-price">' + eur(L.price) + '</span>'
      + '<button class="cart-item-rm" onclick="removeFromCart(\'' + k + '\')">✕</button></div></div>';
  });
  itemsEl.innerHTML = rows;
  var bundle = (cart.starter || cart.pro) && cart.setup ? BUNDLE : 0;
  var total = subtotal - bundle;
  var f = '';
  f += '<div class="cart-line"><span>' + t('Ara toplam', 'Subtotal') + '</span><span>' + eur(subtotal) + '</span></div>';
  if (bundle) f += '<div class="cart-line discount"><span>' + t('Paket indirimi', 'Bundle discount') + '</span><span>−' + eur(bundle) + '</span></div>';
  f += '<div class="cart-total"><span>' + t('Toplam', 'Total') + '</span><span>' + eur(total) + '</span></div>';
  f += '<button class="cart-checkout" onclick="openCheckout()">' + t('Devam Et', 'Continue') + '</button>';
  f += '<div class="cart-note">' + (provisioningMode === 'auto'
    ? t('Gönderimden sonra hesabınız otomatik açılır; ardından 5 adımlı kurulum sihirbazını tamamlayın.', 'Your account is created automatically; then complete the 5-step setup wizard.')
    : t('1 iş günü içinde kurulum ve ödeme adımları için dönüş yapılır.', 'We respond within 1 business day with onboarding and payment steps.')) + '</div>';
  footEl.innerHTML = f;
}

function updateCheckoutFlowHint() {
  var el = document.getElementById('coFlowHint');
  if (!el) return;
  if (provisioningMode === 'auto') {
    el.textContent = lang === 'en'
      ? 'After you submit, your clinic account is created automatically. Log in and complete the 5-step setup wizard (clinic, form, team, notifications, test).'
      : 'Gönderimden sonra klinik hesabınız otomatik açılır. Giriş yapın ve 5 adımlı kurulum sihirbazını tamamlayın (klinik, form, ekip, bildirim, test).';
  } else {
    el.textContent = lang === 'en'
      ? 'This is an application — not instant payment. We contact you within 1 business day with onboarding and payment steps.'
      : 'Bu bir başvurudur — anında ödeme değildir. Onboarding ve ödeme adımları için 1 iş günü içinde sizinle iletişime geçeriz.';
  }
}

function openCheckout() {
  var keys = Object.keys(cart).filter(function (k) { return cart[k]; });
  if (!keys.length) return;
  var rows = '', subtotal = 0;
  if (trialMode) {
    rows = '<div class="row"><span>' + t('CliniPipes Pro · 14 gün ücretsiz deneme', 'CliniPipes Pro · 14-day free trial') + '</span><span>' + t('Ücretsiz', 'Free') + '</span></div>'
      + '<div class="row tot"><span>' + t('Kredi kartı gerekmez', 'No credit card required') + '</span><span></span></div>';
    keys = [];
  }
  keys.forEach(function (k) {
    var L = lineFor(k);
    subtotal += L.price;
    rows += '<div class="row"><span>' + L.name + '</span><span>' + eur(L.price) + '</span></div>';
  });
  var bundle = (cart.starter || cart.pro) && cart.setup ? BUNDLE : 0;
  if (!trialMode) {
    if (bundle) rows += '<div class="row" style="color:var(--g)"><span>' + t('Paket indirimi', 'Bundle') + '</span><span>−' + eur(bundle) + '</span></div>';
    rows += '<div class="row tot"><span>' + t('Toplam', 'Total') + '</span><span>' + eur(subtotal - bundle) + '</span></div>';
  }
  document.getElementById('coSummary').innerHTML = rows;
  document.getElementById('coAgree').checked = false;
  document.getElementById('coPreInfo').checked = false;
  document.getElementById('coDigital').checked = false;
  document.getElementById('coKvkk').checked = false;
  document.getElementById('coTerms').checked = false;
  updateCheckoutConfirm();
  updateCheckoutFlowHint();
  closeCart();
  document.getElementById('coOverlay').classList.add('open');
  document.getElementById('coModal').classList.add('open');
}

function updateCheckoutConfirm() {
  var ok = document.getElementById('coPreInfo').checked
    && document.getElementById('coAgree').checked
    && document.getElementById('coTerms').checked
    && document.getElementById('coDigital').checked
    && document.getElementById('coKvkk').checked;
  var confirmBtn = document.getElementById('coConfirm');
  var buyNowBtn = document.getElementById('coBuyNow');
  if (trialMode) {
    confirmBtn.disabled = !ok;
    confirmBtn.style.display = '';
    if (buyNowBtn) { buyNowBtn.style.display = 'none'; }
  } else {
    confirmBtn.style.display = 'none';
    if (buyNowBtn) { buyNowBtn.disabled = !ok; buyNowBtn.style.display = ''; }
  }
}

function buyNowPurchase() {
  buyNowMode = true;
  confirmPurchase();
}

function closeCheckout() {
  document.getElementById('coOverlay').classList.remove('open');
  document.getElementById('coModal').classList.remove('open');
}

function confirmPurchase() {
  var keys = Object.keys(cart).filter(function (k) { return cart[k]; });
  if (!keys.length) return;
  var clinicName = (document.getElementById('coClinic') || {}).value || '';
  var ownerEmail = (document.getElementById('coEmail') || {}).value || '';
  var phone = (document.getElementById('coPhone') || {}).value || '';
  var honeypot = (document.getElementById('coWebsite') || {}).value || '';
  if (!clinicName.trim() || !ownerEmail.trim()) {
    alert(lang === 'en' ? 'Please enter clinic name and email.' : 'Klinik adı ve e-posta zorunludur.');
    return;
  }
  var btn = document.getElementById('coConfirm');
  if (btn) { btn.disabled = true; btn.textContent = lang === 'en' ? 'Sending…' : 'Gönderiliyor…'; }
  var orderPayload = {
    checkoutToken: checkoutToken,
    website: honeypot,
    clinicName: clinicName.trim(),
    ownerEmail: ownerEmail.trim(),
    ownerName: clinicName.trim(),
    phone: phone.trim(),
    items: keys,
    plan: trialMode ? 'trial' : undefined,
    period: period,
    consents: {
      preInfo: document.getElementById('coPreInfo').checked,
      agree: document.getElementById('coAgree').checked,
      terms: document.getElementById('coTerms').checked,
      digital: document.getElementById('coDigital').checked,
      kvkk: document.getElementById('coKvkk').checked
    }
  };
  // buyNowMode: iyzico ödeme akışı. false: trial hesap aç akışı.
  var endpoint = buyNowMode ? '/api/iyzico-start' : '/api/checkout';
  // Güvenlik anahtarı 30 dakikada ve sunucu her yeniden başladığında geçersiz olur; göndermeden hemen önce taze anahtar alınır.
  fetch('/api/checkout-token', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (d) { if (d && d.token) { checkoutToken = d.token; orderPayload.checkoutToken = d.token; } })
    .catch(function () {})
    .then(function () {
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload)
      });
    })
    .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
    .then(function (res) {
      if (btn) { btn.disabled = false; btn.textContent = lang === 'en' ? 'Submit' : 'Gönder'; }
      if (!res.data.ok) {
        var errMsg = {
          email_exists: lang === 'en'
            ? 'An account already exists for this email address. Sign in at app.clinipipes.com, or use “Forgot password” there.'
            : 'Bu e-posta adresiyle zaten bir hesap var. app.clinipipes.com adresinden giriş yapın ya da oradaki “Şifremi unuttum” bağlantısını kullanın.',
          invalid_checkout_token: lang === 'en' ? 'Your session has expired. Please refresh the page and try again.' : 'Oturum süresi doldu. Lütfen sayfayı yenileyip tekrar deneyin.',
          rate_limited: lang === 'en' ? 'Too many attempts. Please try again in a few minutes.' : 'Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.'
        }[res.data.error];
        alert(errMsg || ((lang === 'en' ? 'Application failed: ' : 'Başvuru gönderilemedi: ') + (res.data.error || '?')));
        buyNowMode = false, trialMode = false;
        return;
      }
      if (buyNowMode && res.data.paymentPageUrl) {
        window.location.href = res.data.paymentPageUrl;
        return;
      }
      buyNowMode = false, trialMode = false;
      closeCheckout();
      alert(res.data.mode === 'provisioned'
        ? (res.data.mailSent === false
          ? (lang === 'en'
            ? 'Your account was created, but we could not send the login email. Set your password at app.clinipipes.com/forgot-password, or contact info@nodustrategy.com.'
            : 'Hesabınız oluşturuldu ancak giriş bilgileri e-postası gönderilemedi. app.clinipipes.com/forgot-password adresinden şifrenizi belirleyebilir ya da info@nodustrategy.com adresine yazabilirsiniz.')
          : (lang === 'en' ? 'Account created! Check your email (including spam), then complete the 5-step setup wizard in the portal.' : 'Hesabınız oluşturuldu! E-postanızdaki (spam klasörü dahil) giriş bilgileriyle portala girin ve 5 adımlı kurulum sihirbazını tamamlayın.'))
        : (lang === 'en' ? 'Application received. We will contact you within 1 business day with onboarding and payment details.' : 'Başvurunuz alındı. Onboarding ve ödeme adımları için 1 iş günü içinde sizinle iletişime geçeceğiz.'));
      refreshCheckoutToken();
    })
    .catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = lang === 'en' ? 'Submit' : 'Gönder'; }
      buyNowMode = false, trialMode = false;
      alert(lang === 'en' ? 'Connection error. Please try again.' : 'Bağlantı hatası. Lütfen tekrar deneyin.');
    });
}

function refreshCheckoutToken() {
  fetch('/api/checkout-token').then(function (r) { return r.json(); }).then(function (d) {
    if (d.token) checkoutToken = d.token;
    if (d.provisioningMode === 'auto' || d.provisioningMode === 'manual') provisioningMode = d.provisioningMode;
    if (typeof d.iyzicoEnabled === 'boolean') iyzicoEnabled = d.iyzicoEnabled;
    if (typeof d.buyNowEnabled === 'boolean') buyNowMode = false, trialMode = false; // buyNow always triggered explicitly
    updateCheckoutFlowHint();
  }).catch(function () {});
}

function fmtUsd(n) {
  return '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function paintCard(id, listM, nowM, listY, nowY, introductoryOn) {
  var card = id === 'Starter' ? document.querySelector('.p-card.p-price-compact')
    : id === 'Pro' ? document.querySelector('.p-card.hot.p-price-compact') : null;
  var w = document.getElementById('was' + id);
  var n = document.getElementById('now' + id);
  var solo = document.getElementById('now' + id + 'Solo');
  var block = id === 'Starter' ? document.getElementById('starterIntroBlock')
    : id === 'Pro' ? document.getElementById('proIntroBlock') : null;
  var oldBlock = card ? card.querySelector('.p-price-old') : null;
  var y = document.getElementById('yr' + id);
  if (n) n.textContent = fmtUsd(nowM);
  if (solo) solo.textContent = fmtUsd(introductoryOn ? nowM : listM);
  if (w) w.textContent = fmtUsd(listM);
  if (block) block.classList.toggle('is-off', !introductoryOn);
  if (oldBlock) oldBlock.classList.toggle('is-off', !introductoryOn);
  if (y) {
    var save = lang === 'en' ? ' — Save 2 months.' : ' — 2 ay bedava';
    var yrSuffix = lang === 'en' ? '/year' : '/yıl';
    var showListY = listY;
    var showNowY = introductoryOn ? nowY : listY;
    if (introductoryOn && showListY !== showNowY) y.innerHTML = '<s>' + fmtUsd(showListY) + yrSuffix + '</s> ' + fmtUsd(showNowY) + yrSuffix + save;
    else y.textContent = fmtUsd(showNowY) + yrSuffix + save;
  }
}

function contactMailAddress(el) {
  var href = (el && el.getAttribute('href')) || '';
  return String(contactEmail || href.replace(/^mailto:/i, '').split('?')[0] || '').trim();
}

function buildMailtoUrl(email) {
  var subject = encodeURIComponent('CliniPipes Destek');
  var body = encodeURIComponent('Merhaba,\n\n');
  return 'mailto:' + email + '?subject=' + subject + '&body=' + body;
}

function attemptMailto(email) {
  email = String(email || '').trim();
  if (!email) return;
  var url = buildMailtoUrl(email);
  try {
    var frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = url;
    document.body.appendChild(frame);
    setTimeout(function () { frame.remove(); }, 3000);
  } catch (e) {}
  try {
    var a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e2) {}
}

function closeContactChooser() {
  var box = document.getElementById('contactChooser');
  if (!box) return;
  box.classList.remove('open');
  box.setAttribute('aria-hidden', 'true');
}

function showContactChooser(email) {
  email = String(email || '').trim();
  if (!email) return;
  var box = document.getElementById('contactChooser');
  if (!box) {
    attemptMailto(email);
    return;
  }
  var mailto = buildMailtoUrl(email);
  var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email);
  var outlook = 'https://outlook.live.com/mail/0/deeplink/compose?to=' + encodeURIComponent(email);
  var emailEl = document.getElementById('contactChooserEmail');
  var mailApp = document.getElementById('contactChooserMailApp');
  var gmailEl = document.getElementById('contactChooserGmail');
  var outlookEl = document.getElementById('contactChooserOutlook');
  var copyBtn = document.getElementById('contactChooserCopy');
  if (emailEl) emailEl.textContent = email;
  if (mailApp) {
    mailApp.href = mailto;
    mailApp.onclick = function (e) {
      e.preventDefault();
      attemptMailto(email);
      closeContactChooser();
      return false;
    };
  }
  if (gmailEl) gmailEl.href = gmail;
  if (outlookEl) outlookEl.href = outlook;
  if (copyBtn) {
    copyBtn.onclick = function () {
      var done = function () {
        copyBtn.textContent = lang === 'en' ? 'Copied!' : 'Kopyalandı!';
        setTimeout(function () {
          copyBtn.textContent = lang === 'en' ? 'Copy email' : 'E-postayı kopyala';
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(done).catch(function () {
          window.prompt(lang === 'en' ? 'Copy email:' : 'E-postayı kopyalayın:', email);
        });
      } else {
        window.prompt(lang === 'en' ? 'Copy email:' : 'E-postayı kopyalayın:', email);
      }
    };
  }
  box.classList.add('open');
  box.setAttribute('aria-hidden', 'false');
}

function openContactMail(e, el) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  var mail = contactMailAddress(el || (e && e.currentTarget));
  if (!mail) return false;
  attemptMailto(mail);
  showContactChooser(mail);
  return false;
}

function applyContactEmail(email) {
  email = String(email || '').trim();
  if (!email) return;
  contactEmail = email;
  var mailto = buildMailtoUrl(email);
  document.querySelectorAll('[data-contact-mail]').forEach(function (el) {
    el.setAttribute('href', mailto);
  });
  var footer = document.getElementById('footerSupportLink');
  if (footer) {
    var tr = 'Destek: ' + email;
    var en = 'Support: ' + email;
    footer.setAttribute('data-tr', tr);
    footer.setAttribute('data-en', en);
    footer.textContent = lang === 'en' ? en : tr;
  }
}

function loadContactEmail() {
  fetch('/legal-seller.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (s) {
    if (s && s.email) applyContactEmail(s.email);
  }).catch(function () {});
}

function applyIntroductoryCampaign(pricing, campaign) {
  introductoryVisible = PricingConfig.isIntroductoryVisible(pricing);
  var strip = document.getElementById('introductoryStrip');
  if (strip) {
    if (!introductoryVisible) {
      strip.style.display = 'none';
    } else {
      var base = lang === 'en'
        ? (campaign.strip_en || 'Introductory pricing — Starter $' + pricing.starter.introductoryPrice + ' · Pro $' + pricing.professional.introductoryPrice)
        : (campaign.strip_tr || 'Tanıtım fiyatı geçerli — Starter $' + pricing.starter.introductoryPrice + ' · Pro $' + pricing.professional.introductoryPrice);
      /* kontenjan sayısı kaldırıldı — sadece tanıtım fiyatı yeterli */
      strip.setAttribute('data-tr', base);
      strip.setAttribute('data-en', base);
      strip.textContent = base;
      strip.style.display = '';
    }
  }
  ['pricingIntroSubtitle', 'ctaIntroEyebrow', 'setupIntroLine'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.style.display = introductoryVisible ? '' : 'none';
  });
  /* kontenjan elementleri gizlendi */
  var slotsStarter = document.getElementById('starterRemainingSlots');
  var slotsPro = document.getElementById('proRemainingSlots');
  if (slotsStarter) slotsStarter.style.display = 'none';
  if (slotsPro) slotsPro.style.display = 'none';
}

function applyPricing(content) {
  var normalized = PricingConfig.normalizePricing(content);
  pricingState = normalized.pricing;
  var p = normalized.pricing;
  var starter = p.starter;
  var pro = p.professional;
  var setup = p.setup;
  BUNDLE = +(p.bundleDiscount || 0);
  PRICES.starter.monthly = PricingConfig.displayMonthly(starter);
  PRICES.starter.yearly = PricingConfig.yearlyPrice(PRICES.starter.monthly);
  PRICES.pro.monthly = PricingConfig.displayMonthly(pro);
  PRICES.pro.yearly = PricingConfig.yearlyPrice(PRICES.pro.monthly);
  PRICES.setup.oneoff = PricingConfig.displayMonthly(setup);
  paintCard('Starter', starter.listPrice, PricingConfig.displayMonthly(starter),
    PricingConfig.yearlyPrice(starter.listPrice), PricingConfig.yearlyPrice(starter.introductoryPrice),
    starter.introductoryPriceActive);
  paintCard('Pro', pro.listPrice, PricingConfig.displayMonthly(pro),
    PricingConfig.yearlyPrice(pro.listPrice), PricingConfig.yearlyPrice(pro.introductoryPrice),
    pro.introductoryPriceActive);
  var setupOn = setup.introductoryPriceActive;
  var wSetup = document.getElementById('wasSetup');
  var nSetup = document.getElementById('nowSetup');
  if (wSetup) wSetup.textContent = fmtUsd(setup.listPrice);
  if (nSetup) nSetup.textContent = fmtUsd(PricingConfig.displayMonthly(setup));
  var setupLine = document.getElementById('setupIntroLine');
  if (setupLine) setupLine.style.display = setupOn ? '' : 'none';
  applyIntroductoryCampaign(p, normalized.introductoryCampaign || {});
}

function refreshIntroductoryUi(content) {
  if (!content || !pricingState) return;
  var normalized = PricingConfig.normalizePricing(content);
  applyIntroductoryCampaign(normalized.pricing, normalized.introductoryCampaign || {});
}

var PORTAL_PRICING_URL = 'https://app.clinipipes.com/api/pricing';

function loadPrices() {
  /* "Aylık X + KDV'den başlayan fiyatlar": en düşük paket fiyatı portaldan (Süper Admin → Paketler) gelir.
     Portala ulaşılamazsa sayfadaki varsayılan ($69) kalır. */
  fetch(PORTAL_PRICING_URL).then(function (r) { return r.json(); }).then(function (d) {
    if (!d || d.fromMonthly == null) return;
    var b = document.querySelector('.from-price b');
    if (b) b.textContent = (d.symbol || '$') + Number(d.fromMonthly).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  }).catch(function () {});
}

function loadDemoData() {
  fetch('/demo-data.json').then(function (r) { return r.json(); }).then(function (d) {
    if (d.hero) applyHeroMock(d.hero);
  }).catch(function () {});
}

var TAG_CLASS = { ok: 'tag-ok', p: 'tag-p', w: 'tag-w', f: 'tag-f' };

function applyHeroMock(h) {
  var kpis = document.getElementById('hm-kpis');
  if (kpis && h.kpis) {
    kpis.querySelectorAll('.mock-kpi').forEach(function (el, i) {
      var k = h.kpis[i]; if (!k) return;
      var v = el.querySelector('.mock-kpi-v');
      var l = el.querySelector('.mock-kpi-l');
      if (v) {
        v.textContent = k.v;
        v.style.color = k.highlight ? 'var(--g)' : '';
      }
      if (l) l.textContent = lang === 'en' ? (k.l_en || k.l_tr) : k.l_tr;
    });
  }
  var rows = document.getElementById('hm-rows');
  if (!rows || !h.rows) return;
  var hdrs = lang === 'en' ? (h.headers_en || h.headers_tr || ['PATIENT', 'STATUS', 'QUOTE']) : (h.headers_tr || ['HASTA', 'DURUM', 'TEKLİF']);
  var hdr = '<div class="mock-table-row" style="padding-bottom:.35rem;margin-bottom:.2rem"><div style="font-size:.62rem;color:rgba(255,255,255,.2);font-weight:600;letter-spacing:.05em">' + hdrs[0] + '</div><div style="font-size:.62rem;color:rgba(255,255,255,.2);font-weight:600">' + hdrs[1] + '</div><div style="font-size:.62rem;color:rgba(255,255,255,.2);font-weight:600;text-align:right">' + hdrs[2] + '</div></div>';
  rows.innerHTML = hdr;
  h.rows.forEach(function (r) {
    var tag = TAG_CLASS[r.tag] || 'tag-w';
    var status = lang === 'en' ? (r.status_en || r.status_tr) : r.status_tr;
    rows.innerHTML += '<div class="mock-table-row"><div><div class="patient-n">' + r.name + '</div><div class="patient-c">' + r.meta + '</div></div><div><span class="mock-tag ' + tag + '">' + status + '</span></div><div class="mock-amt">' + r.amount + '</div></div>';
  });
}

function applyDemo(d) {
  var v = d.version || 1;
  var sec = document.querySelector('.demo .reveal');
  if (sec) {
    var ey = sec.querySelector('.eyebrow');
    var h2 = sec.querySelector('.section-h');
    var p = sec.querySelector('.section-p');
    if (ey && d.eyebrow_tr) { ey.setAttribute('data-tr', d.eyebrow_tr); ey.setAttribute('data-en', d.eyebrow_en || ''); ey.textContent = lang === 'en' ? (d.eyebrow_en || d.eyebrow_tr) : d.eyebrow_tr; }
    if (h2 && d.title_tr) { h2.setAttribute('data-tr', d.title_tr); h2.setAttribute('data-en', d.title_en || ''); h2.innerHTML = lang === 'en' ? (d.title_en || d.title_tr) : d.title_tr; }
    if (p && d.sub_tr) { p.setAttribute('data-tr', d.sub_tr); p.setAttribute('data-en', d.sub_en || ''); p.textContent = lang === 'en' ? (d.sub_en || d.sub_tr) : d.sub_tr; }
  }
  (d.items || []).forEach(function (item) {
    var tab = document.querySelector('.demo-tab[data-demo="' + item.id + '"]');
    if (tab) {
      tab.setAttribute('data-tr', item.tab_tr); tab.setAttribute('data-en', item.tab_en || '');
      tab.textContent = lang === 'en' ? (item.tab_en || item.tab_tr) : item.tab_tr;
    }
    var panel = document.querySelector('.demo-panel[data-demo="' + item.id + '"]');
    if (!panel) return;
    var img = panel.querySelector('img');
    if (img) { img.src = '/demo/' + item.id + '.png?v=' + v; img.alt = item.tab_tr || item.id; }
    var cap = panel.querySelector('.demo-cap');
    if (cap && item.cap_tr) {
      cap.setAttribute('data-tr', item.cap_tr); cap.setAttribute('data-en', item.cap_en || '');
      cap.textContent = lang === 'en' ? (item.cap_en || item.cap_tr) : item.cap_tr;
    }
  });
}

function applyLanding(l) {
  if (l.hero) {
    var h = l.hero;
    var map = [['.h-eyebrow', 'eyebrow'], ['.hero h1', 'title'], ['.hero-desc', 'desc'], ['.h-actions .btn-g', 'btn_primary']];
    map.forEach(function (pair) {
      var el = document.querySelector(pair[0]);
      var k = pair[1];
      if (!el || !h[k + '_tr']) return;
      el.setAttribute('data-tr', h[k + '_tr']); el.setAttribute('data-en', h[k + '_en'] || '');
      if (k === 'title' || k === 'btn_primary') el.innerHTML = lang === 'en' ? (h[k + '_en'] || h[k + '_tr']) : h[k + '_tr'];
      else el.textContent = lang === 'en' ? (h[k + '_en'] || h[k + '_tr']) : h[k + '_tr'];
    });
  }
  if (l.sections) applyLandingSections(l.sections);
  if (l.faq && l.faq.length) {
    document.querySelectorAll('.faq-item').forEach(function (item, i) {
      var f = l.faq[i]; if (!f) return;
      var q = item.querySelector('.faq-q');
      var a = item.querySelector('.faq-a');
      if (q) { q.setAttribute('data-tr', f.q_tr); q.setAttribute('data-en', f.q_en || ''); q.textContent = lang === 'en' ? (f.q_en || f.q_tr) : f.q_tr; }
      if (a) { a.setAttribute('data-tr', f.a_tr); a.setAttribute('data-en', f.a_en || ''); a.textContent = lang === 'en' ? (f.a_en || f.a_tr) : f.a_tr; }
    });
  }
}

function setBi(el, tr, en, html) {
  if (!el || !tr) return;
  el.setAttribute('data-tr', tr);
  el.setAttribute('data-en', en || '');
  var txt = lang === 'en' ? (en || tr) : tr;
  if (html) el.innerHTML = txt;
  else el.textContent = txt;
}

function applyLandingSections(s) {
  if (s.trust) {
    document.querySelectorAll('.h-trust-item').forEach(function (el, i) {
      var t = s.trust[i]; if (!t) return;
      var v = el.querySelector('.trust-val');
      var lbl = el.querySelector('.trust-lbl');
      if (v) v.textContent = t.val;
      if (lbl) setBi(lbl, t.lbl_tr, t.lbl_en);
    });
  }
  if (s.compare) {
    var cmp = document.querySelector('.compare .reveal');
    var c = s.compare;
    if (cmp) {
      setBi(cmp.querySelector('.eyebrow'), c.eyebrow_tr, c.eyebrow_en);
      setBi(cmp.querySelector('.section-h'), c.title_tr, c.title_en, true);
      setBi(cmp.querySelector('.section-p'), c.desc_tr, c.desc_en);
    }
    setBi(document.querySelector('.col-before .compare-head'), c.before_head_tr, c.before_head_en);
    setBi(document.querySelector('.col-after .compare-head'), c.after_head_tr, c.after_head_en);
    renderListItems('.col-before .compare-body', c.before, 'compare');
    renderListItems('.col-after .compare-body', c.after, 'compare');
  }
  if (s.pipeline) {
    var pip = document.querySelector('.pipeline .reveal');
    var p = s.pipeline;
    if (pip) {
      setBi(pip.querySelector('.eyebrow'), p.eyebrow_tr, p.eyebrow_en);
      setBi(pip.querySelector('.section-h'), p.title_tr, p.title_en, true);
      setBi(pip.querySelector('.section-p'), p.desc_tr, p.desc_en);
    }
    var noteWrap = document.getElementById('pipe-note');
    if (noteWrap && p.note_tr) setBi(noteWrap, p.note_tr, p.note_en, true);
    var steps = document.getElementById('pipe-track');
    if (steps && p.steps) {
      steps.innerHTML = p.steps.map(function (st) {
        var title = lang === 'en' ? (st.title_en || st.title_tr) : st.title_tr;
        var desc = lang === 'en' ? (st.desc_en || st.desc_tr) : st.desc_tr;
        return '<div class="pipe-step"><div class="pipe-icon">' + st.icon + '</div><h4 data-tr="' + st.title_tr + '" data-en="' + (st.title_en || '') + '">' + title + '</h4><p data-tr="' + st.desc_tr + '" data-en="' + (st.desc_en || '') + '">' + desc + '</p></div>';
      }).join('');
    }
  }
  if (s.features) {
    var feat = document.querySelector('.features .reveal');
    var f = s.features;
    if (feat) {
      setBi(feat.querySelector('.eyebrow'), f.eyebrow_tr, f.eyebrow_en);
      setBi(feat.querySelector('.section-h'), f.title_tr, f.title_en, true);
      setBi(feat.querySelector('.section-p'), f.desc_tr, f.desc_en);
    }
    var grid = document.querySelector('.feat-grid');
    if (grid && f.items) {
      grid.innerHTML = f.items.map(function (it) {
        var title = lang === 'en' ? (it.title_en || it.title_tr) : it.title_tr;
        var desc = lang === 'en' ? (it.desc_en || it.desc_tr) : it.desc_tr;
        return '<div class="feat"><div class="feat-ic">' + it.icon + '</div><h3 data-tr="' + it.title_tr + '" data-en="' + (it.title_en || '') + '">' + title + '</h3><p data-tr="' + it.desc_tr + '" data-en="' + (it.desc_en || '') + '">' + desc + '</p></div>';
      }).join('');
    }
  }
  if (s.cta) {
    var cta = document.querySelector('.cta-fin .wrap');
    var ct = s.cta;
    if (cta) {
      setBi(cta.querySelector('.eyebrow'), ct.eyebrow_tr, ct.eyebrow_en);
      setBi(cta.querySelector('h2'), ct.title_tr, ct.title_en, true);
      setBi(cta.querySelector('p'), ct.desc_tr, ct.desc_en);
      var btns = cta.querySelectorAll('.cta-group a');
      if (btns[0]) setBi(btns[0], ct.btn_tr, ct.btn_en);
      if (btns[1] && ct.btn2_tr) setBi(btns[1], ct.btn2_tr, ct.btn2_en);
    }
  }
}

function renderListItems(sel, items, type) {
  var body = document.querySelector(sel);
  if (!body || !items) return;
  body.innerHTML = items.map(function (it) {
    var txt = lang === 'en' ? (it.text_en || it.text_tr) : it.text_tr;
    return '<div class="compare-item"><span class="icon">' + it.icon + '</span><span data-tr="' + it.text_tr + '" data-en="' + (it.text_en || '') + '">' + txt + '</span></div>';
  }).join('');
}

document.querySelectorAll('.reveal').forEach(function (el) {
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('in'); });
  }, { threshold: 0.1 }).observe(el);
});

document.addEventListener('DOMContentLoaded', function () {
  renderCart();
  loadContactEmail();
  loadPrices();
  refreshCheckoutToken();
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeContactChooser();
  });
});
