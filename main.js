
(function () {
  'use strict';

  var STORAGE = {
    shopping: 'auraShoppingMode',
    accessibility: 'auraAccessibilityMode',
    cart: 'auraCart',
    wishlist: 'auraWishlist',
    orders: 'auraOrders',
    lastOrder: 'auraLastOrderId',
    users: 'auraUsers',
    session: 'auraSession'
  };

  var ASSISTANT_SESSION_KEY = 'auraAssistantSession';

  var MODE_LABELS = {
    standard: 'Standard',
    visual: 'Visual Impairment',
    hearing: 'Hearing Impairment',
    motor: 'Motor Disability',
    cognitive: 'Cognitive Support'
  };

  var HOVER_CLICK_DURATION = 2000;
  var TRACKING_STEP_MS = 15000;
  var TRACKING_STATUSES = [
    'Order Confirmed',
    'Processing',
    'Shipped',
    'Out for Delivery',
    'Delivered'
  ];

  var CATEGORY_PAGES = {
    Men: 'pages/men.html',
    Women: 'pages/women.html',
    Kids: 'pages/kids.html',
    'New Arrivals': 'pages/new-arrivals.html',
    Sale: 'pages/sale.html'
  };

  var FILTER_MAP = {
    Men: { type: 'category', value: 'Men', label: 'Men' },
    Women: { type: 'category', value: 'Women', label: 'Women' },
    Kids: { type: 'category', value: 'Kids', label: 'Kids' },
    Watches: { type: 'subcategory', value: 'Watches', label: 'Watches' },
    Bags: { type: 'subcategory', value: 'Handbags', label: 'Bags' },
    Perfumes: { type: 'subcategory', value: 'Perfumes', label: 'Perfumes' },
    'New Arrivals': { type: 'category', value: 'New Arrivals', label: 'New Arrivals' },
    Sale: { type: 'category', value: 'Sale', label: 'Sale' }
  };

  var SEARCH_ALIASES = {
    men: { type: 'category', value: 'Men' },
    women: { type: 'category', value: 'Women' },
    woman: { type: 'category', value: 'Women' },
    kids: { type: 'category', value: 'Kids' },
    kid: { type: 'category', value: 'Kids' },
    watches: { type: 'subcategory', value: 'Watches' },
    watch: { type: 'subcategory', value: 'Watches' },
    perfumes: { type: 'subcategory', value: 'Perfumes' },
    perfume: { type: 'subcategory', value: 'Perfumes' },
    bags: { type: 'subcategory', value: 'Handbags' },
    bag: { type: 'subcategory', value: 'Handbags' },
    handbags: { type: 'subcategory', value: 'Handbags' },
    shirts: { type: 'subcategory', value: 'Shirts' },
    shirt: { type: 'subcategory', value: 'Shirts' },
    't-shirts': { type: 'subcategory', value: 'T-Shirts' },
    tops: { type: 'subcategory', value: 'Tops' },
    dresses: { type: 'subcategory', value: 'Dresses' },
    dress: { type: 'subcategory', value: 'Dresses' },
    sneakers: { type: 'subcategory', value: 'Sneakers' },
    sneaker: { type: 'subcategory', value: 'Sneakers' },
    heels: { type: 'subcategory', value: 'Heels' },
    jeans: { type: 'subcategory', value: 'Jeans' },
    sale: { type: 'category', value: 'Sale' },
    'new arrivals': { type: 'category', value: 'New Arrivals' }
  };

  var MOTOR_INTERACTIVE =
    '.btn-quick-view, .btn-add-cart, .btn-wishlist-card, #searchBtn, #modalAddCart, #modalAddWishlist, #productAddCart, ' +
    '#chatSend, .search-clear, .modal-close, .link-btn, .read-aloud-btn, ' +
    'nav li, .mega p, .card, .product-card, .overlay button, .icon-btn, ' +
    '#assistantBtn, .assistant-control-btn, .quick-actions button, .popup-card button:not([data-no-dwell]), ' +
    '#backBtn, #wishlistBtn, #loginSubmit, #registerSubmit, #loginClose, #registerClose';

  var state = {
    shoppingMode: null,
    accessibilityMode: null,
    cart: [],
    wishlist: [],
    session: null,
    products: [],
    activeFilter: null,
    searchQuery: '',
    pageType: 'home',
    pageCategory: null,
    productId: null,
    orderId: null,
    currentModalProduct: null,
    assistantOpen: false
  };

  var lastHoverTarget = null;
  var motorHover = { timer: null, element: null, ring: null, spokeAt: null };

  /* ---------- Path helpers ---------- */

  function getBasePath() {
    var path = window.location.pathname;
    if (path.indexOf('/pages/') !== -1) return '../';
    return '';
  }

  function productsJsonPath() {
    return getBasePath() + 'data/products.json';
  }

  function productPageUrl(id) {
    return getBasePath() + 'product.html?id=' + encodeURIComponent(id);
  }

  function checkoutPageUrl() {
    return getBasePath() + 'checkout.html';
  }

  function confirmationPageUrl(orderId) {
    var url = getBasePath() + 'confirmation.html';
    if (orderId) {
      url += '?orderId=' + encodeURIComponent(orderId);
    }
    return url;
  }

  function trackingPageUrl(orderId) {
    var url = getBasePath() + 'tracking.html';
    if (orderId) {
      url += '?orderId=' + encodeURIComponent(orderId);
    }
    return url;
  }

  function categoryPageUrl(category) {
    var page = CATEGORY_PAGES[category];
    if (!page) return null;
    if (window.location.pathname.indexOf('/pages/') !== -1) {
      return page.replace('pages/', '');
    }
    return page;
  }

  function detectPageConfig() {
    var body = document.body;
    state.pageType = body.getAttribute('data-page') || 'home';
    state.pageCategory = body.getAttribute('data-category') || null;
    var params = new URLSearchParams(window.location.search);
    state.productId = params.get('id');
    state.orderId = params.get('orderId');
    if (state.pageType === 'category' && state.pageCategory) {
      state.activeFilter = resolveFilter(state.pageCategory);
    }
  }

  /* ---------- Storage helpers ---------- */

  function loadState() {
    state.shoppingMode = localStorage.getItem(STORAGE.shopping);
    state.accessibilityMode = localStorage.getItem(STORAGE.accessibility);
    try {
      state.cart = JSON.parse(localStorage.getItem(STORAGE.cart) || '[]');
      if (!Array.isArray(state.cart)) state.cart = [];
    } catch (e) {
      state.cart = [];
    }
    try {
      state.wishlist = JSON.parse(localStorage.getItem(STORAGE.wishlist) || '[]');
      if (!Array.isArray(state.wishlist)) state.wishlist = [];
    } catch (e) {
      state.wishlist = [];
    }
    var raw = localStorage.getItem(STORAGE.session);
    state.session = raw ? JSON.parse(raw) : null;
  }

  function saveShoppingMode(mode) {
    state.shoppingMode = mode;
    localStorage.setItem(STORAGE.shopping, mode);
  }

  function saveAccessibilityMode(mode) {
    state.accessibilityMode = mode;
    if (mode) {
      localStorage.setItem(STORAGE.accessibility, mode);
    } else {
      localStorage.removeItem(STORAGE.accessibility);
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE.cart, JSON.stringify(state.cart));
  }

  function saveWishlist() {
    localStorage.setItem(STORAGE.wishlist, JSON.stringify(state.wishlist));
  }

  function loadOrders() {
    try {
      var orders = JSON.parse(localStorage.getItem(STORAGE.orders) || '[]');
      return Array.isArray(orders) ? orders : [];
    } catch (e) {
      return [];
    }
  }

  function saveOrders(orders) {
    localStorage.setItem(STORAGE.orders, JSON.stringify(orders));
  }

  function getLastOrderId() {
    return localStorage.getItem(STORAGE.lastOrder) || '';
  }

  function setLastOrderId(orderId) {
    if (orderId) {
      localStorage.setItem(STORAGE.lastOrder, orderId);
    } else {
      localStorage.removeItem(STORAGE.lastOrder);
    }
  }

  function getOrderById(orderId) {
    if (!orderId) return null;
    return loadOrders().find(function (order) {
      return order.id === orderId;
    }) || null;
  }

  function getActiveOrder() {
    return getOrderById(state.orderId || getLastOrderId());
  }

  function generateOrderId() {
    var now = new Date();
    var datePart = String(now.getFullYear()).slice(-2) +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0');
    var randomPart = String(Math.floor(Math.random() * 100000)).padStart(5, '0');
    return 'AF-' + datePart + '-' + randomPart;
  }

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE.users) || '[]');
    } catch (e) {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE.users, JSON.stringify(users));
  }

  function saveSession(session) {
    state.session = session;
    if (session) {
      localStorage.setItem(STORAGE.session, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE.session);
    }
  }

  function getAssistantSession() {
    try {
      return JSON.parse(sessionStorage.getItem(ASSISTANT_SESSION_KEY) || '{"messages":[],"open":false}');
    } catch (e) {
      return { messages: [], open: false };
    }
  }

  function saveAssistantSession(session) {
    sessionStorage.setItem(ASSISTANT_SESSION_KEY, JSON.stringify(session));
  }

  function resolveImagePath(path) {
    if (!path) return '';
    if (/^(?:https?:)?\/\//i.test(path) || /^(?:data|blob):/i.test(path)) return path;
    return getBasePath() + path.replace(/^\.\//, '');
  }

  function buildGeneratedImageUrl(product, variant) {
    var department = product.department || product.category || 'Fashion';
    var detail = variant === 'secondary' ? 'alternate angle' : 'front view';
    var description = product.description || ((product.subcategory || 'fashion') + ' product');
    var prompt = encodeURIComponent(
      'realistic ecommerce product photography of ' + product.name +
      ', ' + description +
      ', ' + department + ' fashion, ' + (product.subcategory || 'apparel') +
      ', clean studio lighting, white background, ' + detail + ', highly detailed'
    );
    return 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=' +
      prompt + '&image_size=square_hd';
  }

  function applyProductImage(img, product, variant) {
    if (!img || !product) return;
    var source = variant === 'secondary' ? product.secondaryImage : product.mainImage;
    var fallback = buildGeneratedImageUrl(product, variant);
    img.onerror = function () {
      if (img.dataset.fallbackApplied === '1') return;
      img.dataset.fallbackApplied = '1';
      img.src = fallback;
    };
    img.dataset.fallbackApplied = '0';
    img.src = resolveImagePath(source) || fallback;
  }

  /* ---------- Voice & visual alerts ---------- */

  function canSpeak() {
    return state.accessibilityMode !== 'hearing';
  }

  function speak(text) {
    if (!canSpeak() || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    var utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  }

  function showVisualAlert(message) {
    var el = document.getElementById('visualAlert');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(showVisualAlert._timer);
    showVisualAlert._timer = setTimeout(function () {
      el.classList.remove('show');
    }, 4000);
  }

  function ensureToast() {
    var toast = document.getElementById('cartToast');
    if (toast) return toast;
    toast = document.createElement('div');
    toast.id = 'cartToast';
    toast.className = 'cart-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
    return toast;
  }

  function showToast(message) {
    var toast = ensureToast();
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.classList.remove('show');
    }, 3000);
  }

  function notify(message) {
    if (state.accessibilityMode === 'hearing') {
      showVisualAlert(message);
    } else {
      speak(message);
    }
  }

  function announceSearchResults(count, query) {
    var msg;
    if (count === 0) {
      msg = 'No products found.';
    } else if (count === 1) {
      msg = '1 product found.';
    } else {
      msg = count + ' products found.';
    }
    if (state.accessibilityMode === 'visual' || state.accessibilityMode === 'motor') {
      notify(msg);
    } else if (state.accessibilityMode === 'hearing') {
      showVisualAlert(msg);
    }
  }

  /* ---------- Apply accessibility modes ---------- */

  function clearModeClasses() {
    document.body.classList.remove(
      'mode-visual', 'mode-hearing', 'mode-motor', 'mode-cognitive'
    );
  }

  function applyAccessibilityMode() {
    clearModeClasses();
    var readBtn = document.getElementById('readAloudBtn');
    if (readBtn) readBtn.classList.remove('visible');

    if (state.shoppingMode === 'accessibility' && state.accessibilityMode) {
      document.body.classList.add('mode-' + state.accessibilityMode);
      if (state.accessibilityMode === 'visual' && readBtn) {
        readBtn.classList.add('visible');
      }
    }
    updateModeBadge();
    if (state.products.length) updateProductsUI();
    initMotorHoverClick();
  }

  function updateModeBadge() {
    var badge = document.getElementById('modeBadge');
    if (!badge) return;
    if (state.shoppingMode === 'accessibility' && state.accessibilityMode) {
      badge.textContent = MODE_LABELS[state.accessibilityMode] || '';
      badge.style.display = '';
    } else if (state.shoppingMode === 'standard') {
      badge.textContent = MODE_LABELS.standard;
      badge.style.display = '';
    } else {
      badge.style.display = 'none';
    }
  }

  function activateStandardMode() {
    saveShoppingMode('standard');
    saveAccessibilityMode(null);
    applyAccessibilityMode();
    hidePopup('accessibilityPopup');
    hidePopup('welcomePopup');
    speak('Standard shopping mode enabled.');
  }

  function selectAccessibilityMode(mode) {
    saveShoppingMode('accessibility');
    saveAccessibilityMode(mode);
    applyAccessibilityMode();
    hidePopup('accessibilityPopup');
    hidePopup('welcomePopup');

    var label = MODE_LABELS[mode];
    if (mode === 'hearing') {
      showVisualAlert(label + ' mode enabled. Voice announcements are off.');
    } else {
      speak(label + ' mode enabled.');
      if (mode === 'visual') {
        setTimeout(function () {
          speak('Read Aloud is available in the top navigation bar.');
        }, 2200);
      }
      if (mode === 'motor') {
        setTimeout(function () {
          speak('Motor Disability mode enabled. Hover over any button for 2 seconds to activate it automatically.');
        }, 2200);
      }
    }
  }

  function handleModeSwitch(mode) {
    if (mode === 'standard') {
      activateStandardMode();
      return 'Standard mode is now active.';
    }
    selectAccessibilityMode(mode);
    return MODE_LABELS[mode] + ' mode is now active.';
  }

  /* ---------- Popups ---------- */

  function showPopup(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = 'flex';
  }

  function hidePopup(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }

  function createCollectionPanel(id, title) {
    var panel = document.getElementById(id);
    if (panel) return panel;

    panel = document.createElement('div');
    panel.id = id;
    panel.className = 'popup';
    panel.style.display = 'none';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', id + 'Title');

    panel.innerHTML =
      '<div class="popup-card collection-panel">' +
        '<div class="collection-panel-header">' +
          '<h2 id="' + id + 'Title">' + title + '</h2>' +
          '<button type="button" class="modal-close panel-close" aria-label="Close">&times;</button>' +
        '</div>' +
        '<div id="' + id + 'Content" class="collection-panel-content"></div>' +
      '</div>';

    panel.addEventListener('click', function (e) {
      if (e.target === panel || e.target.closest('.panel-close')) {
        hidePopup(id);
      }
    });

    document.body.appendChild(panel);
    return panel;
  }

  function ensureCollectionPanels() {
    createCollectionPanel('wishlistPanel', 'Wishlist');
    createCollectionPanel('cartPanel', 'Cart');
  }

  function initPopups() {
    var welcome = document.getElementById('welcomePopup');
    var accessibility = document.getElementById('accessibilityPopup');

    if (!state.shoppingMode) {
      showPopup('welcomePopup');
    } else {
      hidePopup('welcomePopup');
      hidePopup('accessibilityPopup');
    }

    var btnStandard = document.getElementById('btnStandard');
    if (btnStandard) {
      btnStandard.onclick = function () {
        activateStandardMode();
      };
    }

    var btnAccessibility = document.getElementById('btnAccessibility');
    if (btnAccessibility) {
      btnAccessibility.onclick = function () {
        hidePopup('welcomePopup');
        showPopup('accessibilityPopup');
      };
    }

    var btnRetry = document.getElementById('btnRetry');
    if (btnRetry) {
      btnRetry.setAttribute('data-no-dwell', 'true');
      btnRetry.onclick = function () {
        hidePopup('accessibilityPopup');
        showPopup('welcomePopup');
      };
    }

    if (accessibility) {
      accessibility.querySelectorAll('[data-mode]').forEach(function (btn) {
        btn.onclick = function () {
          selectAccessibilityMode(btn.getAttribute('data-mode'));
        };
      });
    }
  }

  /* ---------- Read Aloud ---------- */

  function initReadAloud() {
    var btn = document.getElementById('readAloudBtn');
    if (!btn) return;
    btn.onclick = function () {
      var cards = document.querySelectorAll('#categoryCards .card:not(.hidden)');
      var names = [];
      cards.forEach(function (card) {
        var span = card.querySelector('span');
        if (span) names.push(span.textContent);
      });
      var text = 'Shop by category. ' +
        (names.length ? 'Available categories: ' + names.join(', ') + '.' : 'No categories match your search.');
      speak(text);
      if (state.accessibilityMode === 'hearing') {
        showVisualAlert(text);
      }
    };
  }

  /* ---------- Auth ---------- */

  function updateUserDisplay() {
    var display = document.getElementById('userDisplay');
    var btn = document.getElementById('userBtn');
    if (!display) return;
    if (state.session) {
      display.textContent = state.session.username;
      if (btn) {
        btn.title = 'Logout (' + state.session.username + ')';
        btn.setAttribute('data-no-dwell', 'true');
      }
    } else {
      display.textContent = '';
      if (btn) {
        btn.title = 'Account';
        btn.removeAttribute('data-no-dwell');
      }
    }
  }

  function showLogin() {
    document.getElementById('loginError').textContent = '';
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPassword').value = '';
    showPopup('loginModal');
  }

  function showRegister() {
    document.getElementById('registerError').textContent = '';
    document.getElementById('registerUsername').value = '';
    document.getElementById('registerEmail').value = '';
    document.getElementById('registerPassword').value = '';
    hidePopup('loginModal');
    showPopup('registerModal');
  }

  function initAuth() {
    var userBtn = document.getElementById('userBtn');
    if (!userBtn) return;

    userBtn.onclick = function () {
      if (state.session) {
        saveSession(null);
        updateUserDisplay();
        notify('You have been logged out.');
        return;
      }
      showLogin();
    };

    var loginClose = document.getElementById('loginClose');
    if (loginClose) loginClose.onclick = function () { hidePopup('loginModal'); };

    var registerClose = document.getElementById('registerClose');
    if (registerClose) registerClose.onclick = function () { hidePopup('registerModal'); };

    var openRegister = document.getElementById('openRegister');
    if (openRegister) openRegister.onclick = showRegister;

    var openLogin = document.getElementById('openLogin');
    if (openLogin) {
      openLogin.onclick = function () {
        hidePopup('registerModal');
        showLogin();
      };
    }

    var loginSubmit = document.getElementById('loginSubmit');
    if (loginSubmit) {
      loginSubmit.onclick = function () {
        var email = document.getElementById('loginEmail').value.trim();
        var password = document.getElementById('loginPassword').value;
        var err = document.getElementById('loginError');

        if (!email || !password) {
          err.textContent = 'Email and password are required.';
          return;
        }

        var users = getUsers();
        var user = users.find(function (u) {
          return u.email.toLowerCase() === email.toLowerCase();
        });

        if (!user || user.password !== password) {
          err.textContent = 'Invalid email or password.';
          return;
        }

        saveSession({ email: user.email, username: user.username });
        updateUserDisplay();
        hidePopup('loginModal');
        notify('Welcome back, ' + user.username + '!');
      };
    }

    var registerSubmit = document.getElementById('registerSubmit');
    if (registerSubmit) {
      registerSubmit.onclick = function () {
        var username = document.getElementById('registerUsername').value.trim();
        var email = document.getElementById('registerEmail').value.trim();
        var password = document.getElementById('registerPassword').value;
        var err = document.getElementById('registerError');

        if (!username || !email || !password) {
          err.textContent = 'Username, email, and password are required.';
          return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          err.textContent = 'Please enter a valid email address.';
          return;
        }

        var users = getUsers();
        if (users.some(function (u) { return u.email.toLowerCase() === email.toLowerCase(); })) {
          err.textContent = 'An account with this email already exists.';
          return;
        }

        users.push({ username: username, email: email, password: password });
        saveUsers(users);
        saveSession({ email: email, username: username });
        updateUserDisplay();
        hidePopup('registerModal');
        notify('Account created. Welcome, ' + username + '!');
      };
    }

    updateUserDisplay();
  }

  /* ---------- Aura Assistant ---------- */

  var ASSISTANT_RESPONSES = {
    visual: 'Visual Impairment mode increases text size and enables Read Aloud. I can switch you now — use the quick action or say "visual impairment".',
    hearing: 'Hearing Impairment mode disables voice and uses visual alerts instead. Say "hearing impairment" or tap the quick action.',
    motor: 'Motor Disability mode enlarges buttons and enables hover-to-click. Hover over any interactive element for 2 seconds to activate it.',
    cognitive: 'Cognitive Support mode simplifies the interface and reduces clutter. Say "cognitive support" to enable it.',
    voice: 'Voice Commands: try saying "search men", "open login", "read aloud", or "switch to visual mode". Voice works when not in Hearing Impairment mode.',
    hello: 'Hello! I am Aura, your accessibility assistant. Ask about accessibility modes, search, or account help.',
    help: 'I can help with: Visual Impairment, Hearing Impairment, Motor Disability, Cognitive Support, Voice Commands, search, and login.',
    search: 'Use the search bar to find products by name, category, or subcategory. Click the gold Search button or press Enter.',
    login: 'Click the user icon in the header to login or register. Your account is saved locally on this device.',
    track: 'Order tracking is coming soon. For now, contact support@aurafashion.com with your order number.',
    default: 'I can help with accessibility modes, search, login, and voice commands. Try a quick action below or ask for "help".'
  };

  function addChatMessage(text, type) {
    var box = document.getElementById('chatMessages');
    if (!box) return;
    var msg = document.createElement('div');
    msg.className = 'chat-msg ' + (type || 'bot');
    msg.textContent = text;
    box.appendChild(msg);
    box.scrollTop = box.scrollHeight;
    persistChatMessages();
  }

  function persistChatMessages() {
    var box = document.getElementById('chatMessages');
    if (!box) return;
    var messages = [];
    box.querySelectorAll('.chat-msg').forEach(function (msg) {
      messages.push({
        type: msg.classList.contains('user') ? 'user' : 'bot',
        text: msg.textContent
      });
    });
    saveAssistantSession({ messages: messages, open: state.assistantOpen });
  }

  function renderAssistantHistory() {
    var box = document.getElementById('chatMessages');
    if (!box) return;
    box.innerHTML = '';
    var session = getAssistantSession();
    session.messages.forEach(function (message) {
      var msg = document.createElement('div');
      msg.className = 'chat-msg ' + (message.type || 'bot');
      msg.textContent = message.text;
      box.appendChild(msg);
    });
    box.scrollTop = box.scrollHeight;
  }

  function setAssistantOpen(isOpen) {
    var btn = document.getElementById('assistantBtn');
    var box = document.getElementById('assistantBox');
    if (!btn || !box) return;
    state.assistantOpen = !!isOpen;
    box.style.display = isOpen ? 'block' : 'none';
    btn.style.display = isOpen ? 'none' : 'flex';
    persistChatMessages();
  }

  function getAssistantReply(input) {
    var q = input.toLowerCase().trim();
    if (!q) return ASSISTANT_RESPONSES.default;

    if (/read aloud/.test(q)) {
      var readBtn = document.getElementById('readAloudBtn');
      if (readBtn) readBtn.click();
      return 'Reading category content aloud.';
    }
    if (/open login/.test(q)) {
      showLogin();
      return 'Opening login.';
    }
    if (/search\s+(men|women|kids|watches|perfumes|bags|dresses|shirts|sneakers)/.test(q)) {
      var term = q.replace(/.*search\s+/, '').trim();
      var input = document.getElementById('searchInput');
      if (input) {
        input.value = term;
        runSearch({ announce: true });
      }
      return 'Searching for ' + term + '.';
    }

    if (/switch.*standard|enable.*standard|standard mode|use standard/.test(q)) {
      return handleModeSwitch('standard');
    }
    if (/switch.*visual|enable.*visual/.test(q)) {
      return handleModeSwitch('visual');
    }
    if (/switch.*hearing|enable.*hearing/.test(q)) {
      return handleModeSwitch('hearing');
    }
    if (/switch.*motor|enable.*motor/.test(q)) {
      return handleModeSwitch('motor');
    }
    if (/switch.*cognitive|enable.*cognitive/.test(q)) {
      return handleModeSwitch('cognitive');
    }

    if (/visual|sight|blind|read aloud/.test(q)) return ASSISTANT_RESPONSES.visual;
    if (/hearing|deaf|audio|sound/.test(q)) return ASSISTANT_RESPONSES.hearing;
    if (/motor|disability|mobility|click|tap|hover/.test(q)) return ASSISTANT_RESPONSES.motor;
    if (/cognitive|simple|clutter|focus/.test(q)) return ASSISTANT_RESPONSES.cognitive;
    if (/voice|command|speak/.test(q)) return ASSISTANT_RESPONSES.voice;
    if (/hello|hi|hey/.test(q)) return ASSISTANT_RESPONSES.hello;
    if (/help|assist|support/.test(q)) return ASSISTANT_RESPONSES.help;
    if (/search|find|category/.test(q)) return ASSISTANT_RESPONSES.search;
    if (/login|register|account|sign/.test(q)) return ASSISTANT_RESPONSES.login;
    if (/track|order|delivery/.test(q)) return ASSISTANT_RESPONSES.track;

    return ASSISTANT_RESPONSES.default;
  }

  function sendChatMessage() {
    var input = document.getElementById('chatInput');
    var text = input.value.trim();
    if (!text) return;
    addChatMessage(text, 'user');
    input.value = '';
    var reply = getAssistantReply(text);
    setTimeout(function () {
      addChatMessage(reply, 'bot');
      if (canSpeak() && /mode is now active|Opening login|Searching for/.test(reply)) {
        speak(reply);
      }
    }, 300);
  }

  function initAssistant() {
    var btn = document.getElementById('assistantBtn');
    var box = document.getElementById('assistantBox');
    if (!btn || !box) return;

    if (!box.querySelector('.assistant-header')) {
      var title = box.querySelector('h3');
      var header = document.createElement('div');
      header.className = 'assistant-header';
      if (title) {
        title.classList.add('assistant-title');
        header.appendChild(title);
      }
      var controls = document.createElement('div');
      controls.className = 'assistant-controls';
      controls.innerHTML =
        '<button type="button" id="assistantMinimize" class="assistant-control-btn" aria-label="Minimize assistant" title="Minimize">-</button>' +
        '<button type="button" id="assistantClose" class="assistant-control-btn" aria-label="Close assistant" title="Close">&times;</button>';
      header.appendChild(controls);
      box.insertBefore(header, box.firstChild);
    }

    renderAssistantHistory();

    btn.onclick = function () {
      setAssistantOpen(true);
      if (!getAssistantSession().messages.length && !box.dataset.greeted) {
        box.dataset.greeted = '1';
        addChatMessage('Hello! I am Aura. How can I help you today?', 'bot');
      }
    };

    var minimizeBtn = document.getElementById('assistantMinimize');
    if (minimizeBtn) {
      minimizeBtn.onclick = function () {
        setAssistantOpen(false);
      };
    }

    var closeBtn = document.getElementById('assistantClose');
    if (closeBtn) {
      closeBtn.onclick = function () {
        setAssistantOpen(false);
      };
    }

    var chatSend = document.getElementById('chatSend');
    if (chatSend) chatSend.onclick = sendChatMessage;

    var chatInput = document.getElementById('chatInput');
    if (chatInput) {
      chatInput.onkeydown = function (e) {
        if (e.key === 'Enter') sendChatMessage();
      };
    }

    document.querySelectorAll('.quick-actions').forEach(function (actions) {
      if (!actions.querySelector('[data-action="standard"]')) {
        var voiceBtn = actions.querySelector('[data-action="voice"]');
        var standardBtn = document.createElement('button');
        standardBtn.type = 'button';
        standardBtn.setAttribute('data-action', 'standard');
        standardBtn.textContent = 'Standard';
        if (voiceBtn) {
          actions.insertBefore(standardBtn, voiceBtn);
        } else {
          actions.appendChild(standardBtn);
        }
      }
    });

    document.querySelectorAll('.quick-actions [data-action]').forEach(function (btn) {
      btn.onclick = function () {
        var action = btn.getAttribute('data-action');
        if (action === 'voice') {
          addChatMessage('Voice Commands', 'user');
          addChatMessage(ASSISTANT_RESPONSES.voice, 'bot');
          return;
        }
        addChatMessage(MODE_LABELS[action], 'user');
        addChatMessage(handleModeSwitch(action), 'bot');
      };
    });

    setAssistantOpen(!!getAssistantSession().open);
  }

  /* ---------- Product catalog ---------- */

  function formatPrice(price) {
    return '$' + Number(price).toFixed(2);
  }

  function resolveFilter(key) {
    return FILTER_MAP[key] || null;
  }

  function getSearchAlias(query) {
    return SEARCH_ALIASES[query] || null;
  }

  function wordMatch(text, query) {
    if (!text || !query) return false;
    var re = new RegExp('\\b' + query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
    return re.test(text);
  }

  function productMatchesFilter(product, filter) {
    if (!filter) return true;
    if (filter.type === 'category') return product.category === filter.value;
    if (filter.type === 'subcategory') return product.subcategory === filter.value;
    return false;
  }

  function productMatchesSearch(product, query) {
    if (!query) return true;

    var alias = getSearchAlias(query);
    if (alias) {
      if (alias.type === 'category') {
        return product.category === alias.value ||
          (product.department && product.department === alias.value);
      }
      if (alias.type === 'subcategory') {
        return product.subcategory === alias.value;
      }
    }

    if (product.category.toLowerCase() === query) return true;
    if (product.subcategory && product.subcategory.toLowerCase() === query) return true;
    if (product.department && product.department.toLowerCase() === query) return true;

    if (query === 'men') {
      return product.category === 'Men' ||
        product.department === 'Men' ||
        wordMatch(product.name, 'men') ||
        wordMatch(product.description, 'men');
    }
    if (query === 'women' || query === 'woman') {
      return product.category === 'Women' ||
        product.department === 'Women' ||
        wordMatch(product.name, 'women') ||
        wordMatch(product.description, 'women');
    }

    if (wordMatch(product.name, query)) return true;
    if (wordMatch(product.description, query)) return true;
    if (product.subcategory && wordMatch(product.subcategory, query)) return true;

    return false;
  }

  function getFilteredProducts() {
    return state.products.filter(function (product) {
      if (state.pageType === 'category' && state.pageCategory) {
        if (product.category !== state.pageCategory) return false;
        if (state.activeFilter && state.activeFilter.type === 'subcategory') {
          if (product.subcategory !== state.activeFilter.value) return false;
        }
      } else if (!productMatchesFilter(product, state.activeFilter)) {
        return false;
      }
      return productMatchesSearch(product, state.searchQuery);
    });
  }

  function getProductById(id) {
    return state.products.find(function (p) { return p.id === id; }) || null;
  }

  function updateProductsUI() {
    var filtered = getFilteredProducts();
    var title = document.getElementById('productsTitle');
    var countEl = document.getElementById('productCount');
    var noProducts = document.getElementById('noProducts');

    if (title) {
      if (state.pageType === 'category' && state.pageCategory) {
        title.textContent = state.pageCategory + ' Products';
      } else if (state.activeFilter) {
        title.textContent = state.activeFilter.label + ' Products';
      } else if (state.searchQuery) {
        title.textContent = 'Search Results';
      } else {
        title.textContent = 'All Products';
      }
    }

    if (countEl) {
      if (state.pageType === 'category') {
        countEl.textContent = filtered.length + ' product' + (filtered.length === 1 ? '' : 's');
      } else {
        countEl.textContent = filtered.length + ' of ' + state.products.length + ' products';
      }
    }

    if (noProducts) noProducts.hidden = filtered.length > 0;
    renderProductGrid(filtered);
    updateCategoryCardVisibility();
  }

  function updateCategoryCardVisibility() {
    var cards = document.querySelectorAll('#categoryCards .card');
    if (!cards.length) return;
    cards.forEach(function (card) {
      if (!state.searchQuery) {
        card.classList.remove('hidden');
        return;
      }
      var filterKey = card.getAttribute('data-filter');
      var filter = resolveFilter(filterKey);
      var hasMatch = state.products.some(function (product) {
        return productMatchesFilter(product, filter) &&
          productMatchesSearch(product, state.searchQuery);
      });
      card.classList.toggle('hidden', !hasMatch);
    });
  }

  function renderProductGrid(products) {
    var grid = document.getElementById('productGrid');
    if (!grid) return;
    grid.innerHTML = '';

    products.forEach(function (product) {
      var card = document.createElement('article');
      card.className = 'product-card';
      card.dataset.id = product.id;

      card.innerHTML =
        '<img alt="' + product.name + '">' +
        '<div class="product-info">' +
          '<h3>' + product.name + '</h3>' +
          '<p class="product-price">' + formatPrice(product.price) + '</p>' +
          '<p class="product-category">' + product.category +
            (product.subcategory ? ' · ' + product.subcategory : '') + '</p>' +
          '<div class="product-actions">' +
            '<button type="button" class="btn-quick-view">Quick View</button>' +
            '<button type="button" class="btn-wishlist-card" data-product-id="' + product.id + '">Wishlist</button>' +
            '<button type="button" class="btn-add-cart">Add To Cart</button>' +
          '</div>' +
        '</div>';

      applyProductImage(card.querySelector('img'), product, 'main');

      card.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        navigateToProduct(product.id);
      });

      card.querySelector('.btn-quick-view').addEventListener('click', function (e) {
        e.stopPropagation();
        openProductModal(product);
      });

      card.querySelector('.btn-add-cart').addEventListener('click', function (e) {
        e.stopPropagation();
        addToCart(product);
      });

      card.querySelector('.btn-wishlist-card').addEventListener('click', function (e) {
        e.stopPropagation();
        toggleWishlist(product);
      });

      card.addEventListener('mouseenter', function () {
        speakOnceOnHover(card, product.name + '. Price ' + formatPrice(product.price) +
          '. Category ' + product.category + '.');
      });
      card.addEventListener('mouseleave', clearHoverSpeech);

      grid.appendChild(card);
    });

    syncWishlistUI();
  }

  function navigateToProduct(id) {
    window.location.href = productPageUrl(id);
  }

  function openProductModal(product) {
    var modal = document.getElementById('productModal');
    if (!modal || !product) return;

    state.currentModalProduct = product;

    document.getElementById('modalProductName').textContent = product.name;
    document.getElementById('modalProductPrice').textContent = formatPrice(product.price);
    document.getElementById('modalProductCategory').textContent =
      product.category + (product.subcategory ? ' · ' + product.subcategory : '');
    document.getElementById('modalProductDesc').textContent = product.description;
    document.getElementById('modalSizes').textContent = (product.sizes || []).join(', ');
    document.getElementById('modalColors').textContent = (product.colors || []).join(', ');

    var mainImg = document.getElementById('modalMainImage');
    var secImg = document.getElementById('modalSecondaryImage');
    applyProductImage(mainImg, product, 'main');
    mainImg.alt = product.name;
    applyProductImage(secImg, product, 'secondary');
    secImg.alt = product.name + ' alternate view';
    secImg.onclick = function () {
      var temp = mainImg.src;
      mainImg.src = secImg.src;
      secImg.src = temp;
    };

    modal.style.display = 'flex';
    updateWishlistButtonState(document.getElementById('modalAddWishlist'), product.id);

    if (state.accessibilityMode === 'visual') {
      speak(product.name + '. ' + formatPrice(product.price) + '. ' + product.description);
    }
  }

  function closeProductModal() {
    var modal = document.getElementById('productModal');
    if (modal) modal.style.display = 'none';
    state.currentModalProduct = null;
  }

  function applyFilter(filterKey, scrollToProducts) {
    var pageUrl = categoryPageUrl(filterKey);
    if (pageUrl && state.pageType === 'home' && ['Men', 'Women', 'Kids', 'New Arrivals', 'Sale'].indexOf(filterKey) !== -1) {
      window.location.href = pageUrl;
      return;
    }

    state.activeFilter = resolveFilter(filterKey);
    highlightCategoryCard(filterKey);
    updateProductsUI();

    if (scrollToProducts) {
      var section = document.getElementById('productsSection');
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function highlightCategoryCard(filterKey) {
    document.querySelectorAll('#categoryCards .card').forEach(function (card) {
      var key = card.getAttribute('data-filter');
      card.classList.toggle('active-filter', !!filterKey && key === filterKey);
    });
  }

  function loadProducts() {
    return fetch(productsJsonPath())
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load products.json');
        return res.json();
      })
      .then(function (data) {
        state.products = data;
        updateProductsUI();
        if (state.pageType === 'product' && state.productId) {
          renderProductPage();
        }
        return data.length;
      })
      .catch(function (err) {
        console.error(err);
        var countEl = document.getElementById('productCount');
        if (countEl) countEl.textContent = 'Error loading products.';
        return 0;
      });
  }

  function initProductModal() {
    var closeBtn = document.getElementById('productModalClose');
    var modal = document.getElementById('productModal');
    var addBtn = document.getElementById('modalAddCart');
    var wishBtn = document.getElementById('modalAddWishlist');

    if (closeBtn) closeBtn.onclick = closeProductModal;
    if (modal) {
      modal.onclick = function (e) {
        if (e.target === modal) closeProductModal();
      };
    }

    if (addBtn && !wishBtn) {
      var actionGroup = document.createElement('div');
      actionGroup.className = 'modal-action-group';
      addBtn.parentNode.insertBefore(actionGroup, addBtn);
      actionGroup.appendChild(addBtn);
      wishBtn = document.createElement('button');
      wishBtn.type = 'button';
      wishBtn.id = 'modalAddWishlist';
      wishBtn.className = 'btn-wishlist modal-wishlist-btn';
      actionGroup.appendChild(wishBtn);
    }

    if (addBtn) {
      addBtn.onclick = function () {
        if (state.currentModalProduct) addToCart(state.currentModalProduct);
        closeProductModal();
      };
    }
    if (wishBtn) {
      wishBtn.onclick = function () {
        if (state.currentModalProduct) toggleWishlist(state.currentModalProduct);
      };
    }
  }

  /* ---------- Full product page ---------- */

  function renderProductPage() {
    var product = getProductById(state.productId);
    if (!product) {
      var section = document.getElementById('productDetailSection');
      if (section) {
        section.innerHTML = '<p class="no-products">Product not found.</p>';
      }
      return;
    }

    document.title = product.name + ' — Aura Fashion V8';

    var mainImg = document.getElementById('detailMainImage');
    var secImg = document.getElementById('detailSecondaryImage');
    if (mainImg) {
      applyProductImage(mainImg, product, 'main');
      mainImg.alt = product.name;
    }
    if (secImg) {
      applyProductImage(secImg, product, 'secondary');
      secImg.alt = product.name + ' alternate view';
      secImg.onclick = function () {
        var temp = mainImg.src;
        mainImg.src = secImg.src;
        secImg.src = temp;
      };
    }

    var nameEl = document.getElementById('detailProductName');
    if (nameEl) nameEl.textContent = product.name;

    var priceEl = document.getElementById('detailProductPrice');
    if (priceEl) priceEl.textContent = formatPrice(product.price);

    var catEl = document.getElementById('detailProductCategory');
    if (catEl) {
      catEl.textContent = product.category +
        (product.subcategory ? ' · ' + product.subcategory : '');
    }

    var descEl = document.getElementById('detailProductDesc');
    if (descEl) descEl.textContent = product.description;

    var sizesEl = document.getElementById('detailSizes');
    if (sizesEl) sizesEl.textContent = (product.sizes || []).join(', ');

    var colorsEl = document.getElementById('detailColors');
    if (colorsEl) colorsEl.textContent = (product.colors || []).join(', ');

    var addBtn = document.getElementById('productAddCart');
    if (addBtn) {
      addBtn.onclick = function () {
        addToCart(product);
      };
    }

    var wishBtn = document.getElementById('wishlistBtn');
    if (wishBtn) {
      updateWishlistButtonState(wishBtn, product.id);
      wishBtn.onclick = function () {
        toggleWishlist(product);
      };
    }

    if (state.accessibilityMode === 'visual') {
      speak(product.name + '. ' + formatPrice(product.price) + '. ' + product.description);
    }
  }

  function initProductPage() {
    var backBtn = document.getElementById('backBtn');
    if (backBtn) {
      backBtn.onclick = function () {
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = getBasePath() + 'index.html';
        }
      };
    }
  }

  /* ---------- Cart ---------- */

  function createCartEntry(product) {
    return {
      id: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      image: product.mainImage,
      quantity: 1
    };
  }

  function normalizeCart() {
    var changed = false;
    state.cart = state.cart.filter(function (item) {
      return item && item.id;
    }).map(function (item) {
      var quantity = parseInt(item.quantity, 10);
      var price = Number(item.price);
      var normalized = {
        id: item.id,
        name: item.name || 'Product',
        price: isFinite(price) ? price : 0,
        image: item.image || '',
        quantity: quantity > 0 ? quantity : 1
      };
      if (
        normalized.name !== item.name ||
        normalized.price !== item.price ||
        normalized.image !== item.image ||
        normalized.quantity !== item.quantity
      ) {
        changed = true;
      }
      return normalized;
    });
    if (changed) saveCart();
  }

  function getCartQuantity() {
    return state.cart.reduce(function (sum, item) {
      return sum + (item.quantity || 0);
    }, 0);
  }

  function getCartSubtotal(item) {
    return (Number(item.price) || 0) * (Number(item.quantity) || 0);
  }

  function getCartTotal() {
    return state.cart.reduce(function (sum, item) {
      return sum + getCartSubtotal(item);
    }, 0);
  }

  function createWishlistEntry(product) {
    return {
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.mainImage,
      category: product.category,
      subcategory: product.subcategory || '',
      department: product.department || ''
    };
  }

  function normalizeWishlist() {
    state.wishlist = state.wishlist.filter(function (item) {
      return item && item.id;
    });
  }

  function refreshCartSnapshots() {
    if (!state.products.length || !state.cart.length) return;
    var changed = false;
    state.cart = state.cart.map(function (item) {
      var product = getProductById(item.id);
      if (!product) return item;
      var refreshed = createCartEntry(product);
      refreshed.quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      if (
        refreshed.name !== item.name ||
        refreshed.price !== item.price ||
        refreshed.image !== item.image
      ) {
        changed = true;
      }
      return refreshed;
    });
    if (changed) saveCart();
  }

  function refreshWishlistSnapshots() {
    if (!state.products.length || !state.wishlist.length) return;
    state.wishlist = state.wishlist.map(function (item) {
      var product = getProductById(item.id);
      return product ? createWishlistEntry(product) : item;
    });
    saveWishlist();
  }

  function isInWishlist(productId) {
    return state.wishlist.some(function (item) {
      return item.id === productId;
    });
  }

  function getWishlistQuantity() {
    return state.wishlist.length;
  }

  function updateWishlistButtonState(button, productId) {
    if (!button || !productId) return;
    var active = isInWishlist(productId);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    button.classList.toggle('is-active', active);
    if (button.id === 'wishlistBtn') {
      button.textContent = active ? '\u2665 Wishlisted' : '\u2665 Wishlist';
      return;
    }
    button.textContent = active ? 'Wishlisted' : 'Add To Wishlist';
  }

  function updateWishlistCount() {
    var total = getWishlistQuantity();
    document.querySelectorAll('.icon-btn[title="Wishlist"]').forEach(function (btn) {
      btn.classList.add('wishlist-btn');
      var badge = btn.querySelector('.wishlist-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'wishlist-count';
        badge.setAttribute('aria-live', 'polite');
        btn.appendChild(badge);
      }
      badge.textContent = total;
      badge.style.display = total ? 'inline-flex' : 'none';
      btn.setAttribute('aria-label', total ? 'Wishlist with ' + total + ' item' + (total === 1 ? '' : 's') : 'Wishlist');
    });
  }

  function syncWishlistUI() {
    updateWishlistCount();
    document.querySelectorAll('.btn-wishlist-card[data-product-id]').forEach(function (btn) {
      updateWishlistButtonState(btn, btn.getAttribute('data-product-id'));
    });
    updateWishlistButtonState(document.getElementById('wishlistBtn'), state.productId);
    if (state.currentModalProduct) {
      updateWishlistButtonState(document.getElementById('modalAddWishlist'), state.currentModalProduct.id);
    }
    renderWishlistPanel();
  }

  function addToWishlist(product) {
    if (!product || !product.id || isInWishlist(product.id)) return false;
    state.wishlist.push(createWishlistEntry(product));
    saveWishlist();
    syncWishlistUI();
    showToast('✓ Product added to wishlist');
    notify(product.name + ' added to wishlist.');
    return true;
  }

  function removeFromWishlist(productId, silent) {
    var existingLength = state.wishlist.length;
    state.wishlist = state.wishlist.filter(function (item) {
      return item.id !== productId;
    });
    if (state.wishlist.length === existingLength) return false;
    saveWishlist();
    syncWishlistUI();
    if (!silent) {
      showToast('✓ Product removed from wishlist');
      notify('Product removed from wishlist.');
    }
    return true;
  }

  function toggleWishlist(product) {
    if (!product || !product.id) return;
    if (isInWishlist(product.id)) {
      removeFromWishlist(product.id);
    } else {
      addToWishlist(product);
    }
  }

  function updateCartCount() {
    var total = getCartQuantity();
    document.querySelectorAll('.icon-btn[title="Cart"]').forEach(function (btn) {
      btn.classList.add('cart-btn');
      var badge = btn.querySelector('.cart-count');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'cart-count';
        badge.setAttribute('aria-live', 'polite');
        btn.appendChild(badge);
      }
      badge.textContent = total;
      badge.style.display = total ? 'inline-flex' : 'none';
      btn.setAttribute('aria-label', total ? 'Cart with ' + total + ' item' + (total === 1 ? '' : 's') : 'Cart');
    });
  }

  function syncCartUI() {
    updateCartCount();
    renderCartPanel();
    renderCheckoutPage();
  }

  function renderCollectionItems(targetId, items, emptyMessage, itemType) {
    var target = document.getElementById(targetId);
    if (!target) return;
    if (!items.length) {
      target.innerHTML = '<p class="collection-empty">' + emptyMessage + '</p>';
      return;
    }

    var html = '<div class="collection-list">';
    items.forEach(function (item) {
      var countMarkup = itemType === 'cart'
        ? '<p class="collection-meta">Quantity: ' + (item.quantity || 1) + '</p>'
        : '<p class="collection-meta">' + (item.category || '') + (item.subcategory ? ' · ' + item.subcategory : '') + '</p>';

      html +=
        '<article class="collection-item" data-product-id="' + item.id + '">' +
          '<img src="' + (resolveImagePath(item.image) || buildGeneratedImageUrl(item, 'main')) + '" alt="' + item.name + '">' +
          '<div class="collection-item-info">' +
            '<h3>' + item.name + '</h3>' +
            countMarkup +
            '<p class="collection-price">' + formatPrice(item.price || 0) + '</p>' +
          '</div>' +
          '<div class="collection-item-actions">' +
            '<button type="button" class="collection-view-btn">View</button>' +
            '<button type="button" class="collection-remove-btn" data-no-dwell="true">Remove</button>' +
          '</div>' +
        '</article>';
    });
    html += '</div>';

    if (itemType === 'cart') {
      html += '<p class="collection-summary">Total items: ' + getCartQuantity() + '</p>';
    } else {
      html += '<p class="collection-summary">Saved items: ' + getWishlistQuantity() + '</p>';
    }

    target.innerHTML = html;

    target.querySelectorAll('.collection-item img').forEach(function (img) {
      img.onerror = function () {
        var card = img.closest('.collection-item');
        if (!card || img.dataset.fallbackApplied === '1') return;
        img.dataset.fallbackApplied = '1';
        var product = getProductById(card.getAttribute('data-product-id'));
        if (product) {
          img.src = buildGeneratedImageUrl(product, 'main');
        }
      };
    });
  }

  function renderWishlistPanel() {
    renderCollectionItems('wishlistPanelContent', state.wishlist, 'Your wishlist is empty.', 'wishlist');
  }

  function renderCartPanel() {
    var target = document.getElementById('cartPanelContent');
    if (!target) return;

    if (!state.cart.length) {
      target.innerHTML =
        '<div class="cart-panel-empty">' +
          '<p class="collection-empty">Your cart is empty.</p>' +
          '<p class="cart-panel-empty-note">Add products to review them here before checkout.</p>' +
          '<a class="cart-continue-link" href="' + (getBasePath() + 'index.html') + '">Continue Shopping</a>' +
        '</div>';
      return;
    }

    var totalItems = getCartQuantity();
    var cartTotal = getCartTotal();
    var html = '<div class="cart-panel-layout"><div class="collection-list cart-panel-items">';

    state.cart.forEach(function (item) {
      html +=
        '<article class="collection-item cart-item" data-product-id="' + item.id + '">' +
          '<img src="' + (resolveImagePath(item.image) || buildGeneratedImageUrl(item, 'main')) + '" alt="' + item.name + '">' +
          '<div class="collection-item-info cart-item-info">' +
            '<h3>' + item.name + '</h3>' +
            '<p class="collection-meta">Unit Price: ' + formatPrice(item.price || 0) + '</p>' +
            '<p class="cart-item-status">In stock</p>' +
            '<div class="cart-quantity-row">' +
              '<div class="cart-quantity-controls" role="group" aria-label="Quantity controls">' +
                '<button type="button" class="cart-qty-btn" data-action="decrease"' + (item.quantity <= 1 ? ' disabled' : '') + '>-</button>' +
                '<span class="cart-qty-value">' + (item.quantity || 1) + '</span>' +
                '<button type="button" class="cart-qty-btn" data-action="increase">+</button>' +
              '</div>' +
              '<p class="cart-item-subtotal">Subtotal: ' + formatPrice(getCartSubtotal(item)) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="collection-item-actions cart-item-actions">' +
            '<button type="button" class="collection-view-btn">View</button>' +
            '<button type="button" class="collection-remove-btn" data-no-dwell="true">Remove item</button>' +
          '</div>' +
        '</article>';
    });

    html +=
      '</div>' +
      '<aside class="cart-summary-card">' +
        '<p class="cart-summary-label">Subtotal (' + totalItems + ' item' + (totalItems === 1 ? '' : 's') + ')</p>' +
        '<p class="cart-summary-total">' + formatPrice(cartTotal) + '</p>' +
        '<p class="cart-summary-note">Shipping and taxes are reviewed at checkout. Cart updates save automatically.</p>' +
        '<button type="button" class="btn-primary cart-checkout-btn">Proceed to Checkout</button>' +
      '</aside>' +
      '</div>';

    target.innerHTML = html;

    target.querySelectorAll('.collection-item img').forEach(function (img) {
      img.onerror = function () {
        var card = img.closest('.collection-item');
        if (!card || img.dataset.fallbackApplied === '1') return;
        img.dataset.fallbackApplied = '1';
        var product = getProductById(card.getAttribute('data-product-id'));
        if (product) {
          img.src = buildGeneratedImageUrl(product, 'main');
        }
      };
    });
  }

  function openCollectionPanel(id) {
    ensureCollectionPanels();
    if (id === 'wishlistPanel') renderWishlistPanel();
    if (id === 'cartPanel') renderCartPanel();
    showPopup(id);
  }

  function initCollectionPanelActions() {
    document.addEventListener('click', function (e) {
      var checkoutBtn = e.target.closest('.cart-checkout-btn');
      if (checkoutBtn) {
        navigateToCheckout();
        return;
      }

      var qtyBtn = e.target.closest('.cart-qty-btn');
      if (qtyBtn) {
        var qtyItem = qtyBtn.closest('.collection-item');
        if (!qtyItem) return;
        var productId = qtyItem.getAttribute('data-product-id');
        if (qtyBtn.getAttribute('data-action') === 'increase') {
          incrementCartItem(productId);
        } else {
          decrementCartItem(productId);
        }
        return;
      }

      var panelItem = e.target.closest('.collection-item');
      if (!panelItem) return;
      var productId = panelItem.getAttribute('data-product-id');
      if (e.target.closest('.collection-view-btn')) {
        navigateToProduct(productId);
        return;
      }
      if (e.target.closest('.collection-remove-btn')) {
        if (panelItem.closest('#wishlistPanel')) {
          removeFromWishlist(productId, false);
        } else if (panelItem.closest('#cartPanel')) {
          removeFromCart(productId);
        }
      }
    });
  }

  function setCartItemQuantity(productId, quantity, options) {
    options = options || {};
    var item = state.cart.find(function (entry) {
      return entry.id === productId;
    });
    if (!item) return false;

    var nextQuantity = Math.max(1, parseInt(quantity, 10) || 1);
    if (item.quantity === nextQuantity) return false;

    item.quantity = nextQuantity;
    saveCart();
    syncCartUI();

    if (!options.silent) {
      showToast('✓ Cart updated');
      notify('Cart updated.');
    }
    return true;
  }

  function incrementCartItem(productId) {
    var item = state.cart.find(function (entry) {
      return entry.id === productId;
    });
    if (!item) return;
    setCartItemQuantity(productId, item.quantity + 1, { silent: true });
  }

  function decrementCartItem(productId) {
    var item = state.cart.find(function (entry) {
      return entry.id === productId;
    });
    if (!item || item.quantity <= 1) return;
    setCartItemQuantity(productId, item.quantity - 1, { silent: true });
  }

  function navigateToCheckout() {
    if (!state.cart.length) {
      notify('Your cart is empty.');
      return;
    }
    window.location.href = checkoutPageUrl();
  }

  function addToCart(product) {
    if (!product || !product.id) return;
    var existing = state.cart.find(function (item) {
      return item.id === product.id;
    });
    if (existing) {
      existing.quantity += 1;
    } else {
      state.cart.push(createCartEntry(product));
    }
    saveCart();
    syncCartUI();
    showToast('✓ Product added to cart successfully');
    notify('Product added to cart successfully.');
  }

  function removeFromCart(productId) {
    var existingLength = state.cart.length;
    state.cart = state.cart.filter(function (item) {
      return item.id !== productId;
    });
    if (existingLength === state.cart.length) return;
    saveCart();
    syncCartUI();
    showToast('✓ Product removed from cart');
    notify('Product removed from cart.');
  }

  /* ---------- Checkout ---------- */

  function getPaymentMethodLabel(method) {
    return method === 'cod' ? 'Cash on Delivery' : 'Credit / Debit Card';
  }

  function formatCardNumberInput(value) {
    var digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }

  function formatExpiryInput(value) {
    var digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return digits.slice(0, 2) + '/' + digits.slice(2);
  }

  function buildOrderItemsMarkup(items) {
    return items.map(function (item) {
      return (
        '<article class="checkout-summary-item">' +
          '<div>' +
            '<h3>' + item.name + '</h3>' +
            '<p>Qty: ' + item.quantity + '</p>' +
          '</div>' +
          '<p>' + formatPrice(getCartSubtotal(item)) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function formatDeliveryAddress(address) {
    if (!address) return '';
    return [
      address.addressLine,
      address.city,
      address.country,
      address.postalCode
    ].filter(Boolean).join(', ');
  }

  function getTrackingStatusIndex(order) {
    if (!order || !order.createdAt) return 0;
    var elapsed = Date.now() - Date.parse(order.createdAt);
    if (elapsed <= 0) return 0;
    return Math.min(TRACKING_STATUSES.length - 1, Math.floor(elapsed / TRACKING_STEP_MS));
  }

  function updateCardPaymentVisibility() {
    var cardFields = document.getElementById('cardPaymentFields');
    var cardRadio = document.querySelector('input[name="paymentMethod"][value="card"]');
    if (!cardFields || !cardRadio) return;
    var showCardFields = cardRadio.checked;
    cardFields.hidden = !showCardFields;
  }

  function renderCheckoutPage() {
    if (state.pageType !== 'checkout') return;
    var summary = document.getElementById('checkoutSummary');
    var layout = document.getElementById('checkoutLayout');
    var emptyState = document.getElementById('checkoutEmptyState');
    var placeOrderBtn = document.getElementById('placeOrderBtn');

    if (!summary || !layout || !emptyState) return;

    if (!state.cart.length) {
      layout.hidden = true;
      emptyState.hidden = false;
      summary.innerHTML = '';
      if (placeOrderBtn) placeOrderBtn.disabled = true;
      return;
    }

    layout.hidden = false;
    emptyState.hidden = true;
    if (placeOrderBtn) placeOrderBtn.disabled = false;
    summary.innerHTML =
      '<div class="checkout-summary-list">' + buildOrderItemsMarkup(state.cart) + '</div>' +
      '<div class="checkout-total-row"><span>Cart total</span><strong>' + formatPrice(getCartTotal()) + '</strong></div>';

    var fullNameInput = document.getElementById('checkoutFullName');
    var emailInput = document.getElementById('checkoutEmail');
    if (fullNameInput && !fullNameInput.value && state.session && state.session.username) {
      fullNameInput.value = state.session.username;
    }
    if (emailInput && !emailInput.value && state.session && state.session.email) {
      emailInput.value = state.session.email;
    }
    updateCardPaymentVisibility();
  }

  function getCheckoutFormValues() {
    var paymentMethod = document.querySelector('input[name="paymentMethod"]:checked');
    return {
      fullName: (document.getElementById('checkoutFullName') || {}).value || '',
      email: (document.getElementById('checkoutEmail') || {}).value || '',
      phone: (document.getElementById('checkoutPhone') || {}).value || '',
      addressLine: (document.getElementById('checkoutAddress') || {}).value || '',
      city: (document.getElementById('checkoutCity') || {}).value || '',
      country: (document.getElementById('checkoutCountry') || {}).value || '',
      postalCode: (document.getElementById('checkoutPostalCode') || {}).value || '',
      paymentMethod: paymentMethod ? paymentMethod.value : 'card',
      cardholderName: (document.getElementById('cardholderName') || {}).value || '',
      cardNumber: (document.getElementById('cardNumber') || {}).value || '',
      expiryDate: (document.getElementById('expiryDate') || {}).value || '',
      cvv: (document.getElementById('cvv') || {}).value || ''
    };
  }

  function validateCheckout(values) {
    if (!values.fullName.trim()) return 'Full Name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) return 'Please enter a valid Email Address.';
    if (!/^[0-9+\-\s()]{7,20}$/.test(values.phone.trim())) return 'Please enter a valid Phone Number.';
    if (!values.addressLine.trim()) return 'Delivery Address is required.';
    if (!values.city.trim()) return 'City is required.';
    if (!values.country.trim()) return 'Country is required.';
    if (!values.postalCode.trim()) return 'Postal Code is required.';

    if (values.paymentMethod === 'card') {
      if (!/^[A-Za-z ]+$/.test(values.cardholderName.trim()) || !values.cardholderName.trim()) {
        return 'Cardholder Name must contain letters and spaces only.';
      }
      if (!/^\d{4} \d{4} \d{4} \d{4}$/.test(values.cardNumber.trim())) {
        return 'Card Number must be 16 digits in the format 1234 5678 9012 3456.';
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(values.expiryDate.trim())) {
        return 'Expiry Date must use MM/YY format.';
      }
      if (!/^\d{3}$/.test(values.cvv.trim())) {
        return 'CVV must be exactly 3 digits.';
      }
    }

    return '';
  }

  function handleCheckoutSubmit(e) {
    e.preventDefault();
    var errorEl = document.getElementById('checkoutError');
    var values = getCheckoutFormValues();
    var errorMessage = validateCheckout(values);

    if (errorEl) errorEl.textContent = errorMessage;
    if (errorMessage) return;
    if (!state.cart.length) {
      if (errorEl) errorEl.textContent = 'Your cart is empty.';
      return;
    }

    var order = {
      id: generateOrderId(),
      createdAt: new Date().toISOString(),
      items: state.cart.map(function (item) {
        return {
          id: item.id,
          name: item.name,
          price: item.price,
          image: item.image,
          quantity: item.quantity
        };
      }),
      total: getCartTotal(),
      paymentMethod: values.paymentMethod,
      paymentLabel: getPaymentMethodLabel(values.paymentMethod),
      customer: {
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phone: values.phone.trim()
      },
      delivery: {
        addressLine: values.addressLine.trim(),
        city: values.city.trim(),
        country: values.country.trim(),
        postalCode: values.postalCode.trim()
      }
    };

    var orders = loadOrders();
    orders.unshift(order);
    saveOrders(orders);
    setLastOrderId(order.id);

    state.cart = [];
    saveCart();
    syncCartUI();

    window.location.href = confirmationPageUrl(order.id);
  }

  function initCheckoutPage() {
    if (state.pageType !== 'checkout') return;
    var form = document.getElementById('checkoutForm');
    if (!form) return;

    var cardNumberInput = document.getElementById('cardNumber');
    var expiryInput = document.getElementById('expiryDate');
    var cvvInput = document.getElementById('cvv');

    form.addEventListener('submit', handleCheckoutSubmit);

    document.querySelectorAll('input[name="paymentMethod"]').forEach(function (input) {
      input.addEventListener('change', updateCardPaymentVisibility);
    });

    if (cardNumberInput) {
      cardNumberInput.addEventListener('input', function () {
        cardNumberInput.value = formatCardNumberInput(cardNumberInput.value);
      });
    }

    if (expiryInput) {
      expiryInput.addEventListener('input', function () {
        expiryInput.value = formatExpiryInput(expiryInput.value);
      });
    }

    if (cvvInput) {
      cvvInput.addEventListener('input', function () {
        cvvInput.value = cvvInput.value.replace(/\D/g, '').slice(0, 3);
      });
    }

    renderCheckoutPage();
  }

  function renderConfirmationPage() {
    if (state.pageType !== 'confirmation') return;
    var container = document.getElementById('confirmationPageContent');
    if (!container) return;

    var order = getActiveOrder();
    if (!order) {
      container.innerHTML =
        '<section class="checkout-empty-state">' +
          '<h1>No order found</h1>' +
          '<p>Complete checkout first to view your order confirmation.</p>' +
          '<a class="btn-primary confirmation-link-btn" href="' + (getBasePath() + 'index.html') + '">Return to Home</a>' +
        '</section>';
      return;
    }

    container.innerHTML =
      '<section class="confirmation-hero">' +
        '<p class="checkout-eyebrow">Order successful</p>' +
        '<h1>Thank you for shopping with Aura Fashion</h1>' +
        '<p>Your university project checkout has been completed successfully.</p>' +
      '</section>' +
      '<section class="confirmation-layout">' +
        '<div class="checkout-card confirmation-details">' +
          '<h2>Order Summary</h2>' +
          '<p><strong>Order ID:</strong> ' + order.id + '</p>' +
          '<p><strong>Payment Method:</strong> ' + order.paymentLabel + '</p>' +
          '<p><strong>Total Amount:</strong> ' + formatPrice(order.total) + '</p>' +
          '<p><strong>Delivery Address:</strong> ' + formatDeliveryAddress(order.delivery) + '</p>' +
          '<div class="checkout-summary-list">' + buildOrderItemsMarkup(order.items) + '</div>' +
        '</div>' +
        '<div class="checkout-card confirmation-actions">' +
          '<h2>Next Step</h2>' +
          '<p>Track your order status with simulated delivery updates.</p>' +
          '<a class="btn-primary confirmation-link-btn" href="' + trackingPageUrl(order.id) + '">Track Order</a>' +
          '<a class="btn-secondary confirmation-link-btn secondary-link-btn" href="' + (getBasePath() + 'index.html') + '">Continue Shopping</a>' +
        '</div>' +
      '</section>';
  }

  var trackingTimer = null;

  function renderTrackingPage() {
    if (state.pageType !== 'tracking') return;
    var container = document.getElementById('trackingPageContent');
    if (!container) return;

    var order = getActiveOrder();
    if (!order) {
      container.innerHTML =
        '<section class="checkout-empty-state">' +
          '<h1>No tracking details found</h1>' +
          '<p>Place an order first to see simulated tracking updates.</p>' +
          '<a class="btn-primary confirmation-link-btn" href="' + (getBasePath() + 'index.html') + '">Return to Home</a>' +
        '</section>';
      return;
    }

    var statusIndex = getTrackingStatusIndex(order);
    var stepsMarkup = TRACKING_STATUSES.map(function (status, index) {
      var className = 'tracking-step';
      if (index < statusIndex) className += ' is-complete';
      if (index === statusIndex) className += ' is-current';
      return (
        '<div class="' + className + '">' +
          '<div class="tracking-dot"></div>' +
          '<div>' +
            '<h3>' + status + '</h3>' +
            '<p>' + (index < statusIndex ? 'Completed' : index === statusIndex ? 'Current simulated status' : 'Pending') + '</p>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    container.innerHTML =
      '<section class="tracking-hero">' +
        '<p class="checkout-eyebrow">Order tracking</p>' +
        '<h1>Track order ' + order.id + '</h1>' +
        '<p>Statuses update automatically for demonstration purposes.</p>' +
      '</section>' +
      '<section class="tracking-layout">' +
        '<div class="checkout-card tracking-timeline">' +
          '<h2>Delivery Status</h2>' +
          '<div class="tracking-steps">' + stepsMarkup + '</div>' +
        '</div>' +
        '<div class="checkout-card tracking-summary-card">' +
          '<h2>Order Details</h2>' +
          '<p><strong>Current Status:</strong> ' + TRACKING_STATUSES[statusIndex] + '</p>' +
          '<p><strong>Payment Method:</strong> ' + order.paymentLabel + '</p>' +
          '<p><strong>Total Amount:</strong> ' + formatPrice(order.total) + '</p>' +
          '<p><strong>Delivery Address:</strong> ' + formatDeliveryAddress(order.delivery) + '</p>' +
          '<div class="checkout-summary-list">' + buildOrderItemsMarkup(order.items) + '</div>' +
        '</div>' +
      '</section>';
  }

  function initTrackingPage() {
    if (state.pageType !== 'tracking') return;
    renderTrackingPage();
    if (trackingTimer) window.clearInterval(trackingTimer);
    trackingTimer = window.setInterval(function () {
      renderTrackingPage();
      var order = getActiveOrder();
      if (getTrackingStatusIndex(order) >= TRACKING_STATUSES.length - 1) {
        window.clearInterval(trackingTimer);
      }
    }, 5000);
  }

  /* ---------- Visual impairment hover speech ---------- */

  function speakOnceOnHover(target, text) {
    if (state.accessibilityMode !== 'visual' && state.accessibilityMode !== 'motor') return;
    if (lastHoverTarget === target) return;
    lastHoverTarget = target;
    speak(text);
  }

  function clearHoverSpeech() {
    lastHoverTarget = null;
  }

  /* ---------- Search ---------- */

  function formatSearchResultsText(count, queryText) {
    if (!queryText) return '';
    if (count === 0) return 'No products found.';
    if (count === 1) return '1 product found.';
    return count + ' products found.';
  }

  function runSearch(options) {
    options = options || {};
    var input = document.getElementById('searchInput');
    var results = document.getElementById('searchResults');
    if (!input) return;

    state.searchQuery = input.value.trim().toLowerCase();

    if (state.pageType === 'home' && state.searchQuery) {
      state.activeFilter = null;
      highlightCategoryCard(null);
    }

    var filtered = getFilteredProducts();

    if (results) {
      results.textContent = state.searchQuery
        ? formatSearchResultsText(filtered.length, input.value.trim())
        : '';
    }

    updateProductsUI();

    if (state.searchQuery && options.announce) {
      var section = document.getElementById('productsSection');
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      announceSearchResults(filtered.length, input.value.trim());
    }
  }

  function clearSearch() {
    var input = document.getElementById('searchInput');
    var results = document.getElementById('searchResults');
    if (input) input.value = '';
    state.searchQuery = '';
    if (results) results.textContent = '';
    if (state.pageType === 'home') {
      state.activeFilter = null;
      highlightCategoryCard(null);
    }
    updateProductsUI();
  }

  function initSearch() {
    var input = document.getElementById('searchInput');
    var searchBtn = document.getElementById('searchBtn');
    var clearBtn = document.getElementById('searchClear');
    var headerBtn = document.getElementById('headerSearchBtn');

    if (!input) return;

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        runSearch({ announce: true });
      }
    });

    input.addEventListener('input', function () {
      if (!input.value.trim()) {
        clearSearch();
      } else {
        runSearch({ announce: false });
      }
    });

    if (searchBtn) searchBtn.onclick = function () { runSearch({ announce: true }); };

    if (clearBtn) {
      clearBtn.onclick = function () {
        clearSearch();
        input.focus();
      };
    }

    if (headerBtn) {
      headerBtn.onclick = function () {
        if (input) {
          input.focus();
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          window.location.href = getBasePath() + 'index.html';
        }
      };
    }
  }

  function initHeaderIcons() {
    var wishlistBtn = document.querySelector('.icon-btn[title="Wishlist"]');
    var cartBtn = document.querySelector('.icon-btn[title="Cart"]');

    if (wishlistBtn) {
      wishlistBtn.onclick = function () {
        openCollectionPanel('wishlistPanel');
      };
    }

    if (cartBtn) {
      cartBtn.onclick = function () {
        openCollectionPanel('cartPanel');
      };
    }
  }

  function closeOpenOverlays() {
    closeProductModal();
    hidePopup('wishlistPanel');
    hidePopup('cartPanel');
    setAssistantOpen(false);
  }

  function initKeyboardShortcuts() {
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (document.getElementById('productModal') && document.getElementById('productModal').style.display === 'flex') {
        closeProductModal();
      }
      hidePopup('wishlistPanel');
      hidePopup('cartPanel');
      if (state.assistantOpen) setAssistantOpen(false);
    });
  }

  /* ---------- Motor disability hover-to-click ---------- */

  function isMotorModeActive() {
    return state.shoppingMode === 'accessibility' && state.accessibilityMode === 'motor';
  }

  function isBothModesActive() {
    return isMotorModeActive() && document.body.classList.contains('mode-visual');
  }

  function isDangerousElement(el) {
    if (!el) return true;
    if (el.hasAttribute('data-no-dwell')) return true;
    if (el.id === 'btnRetry') return true;
    if (el.id === 'userBtn' && state.session) return true;
    if (el.closest('#accessibilityPopup') && /reset/i.test(el.textContent)) return true;
    var text = (el.textContent || '').toLowerCase();
    if (/logout|delete|reset accessibility|close account/.test(text)) return true;
    return false;
  }

  function findMotorTarget(el) {
    if (!el || !el.closest) return null;
    if (isDangerousElement(el)) return null;

    var selectors = MOTOR_INTERACTIVE.split(',').map(function (s) { return s.trim(); });
    for (var i = 0; i < selectors.length; i++) {
      var match = el.closest(selectors[i]);
      if (match && !isDangerousElement(match)) return match;
    }
    return null;
  }

  function createProgressRing(target) {
    removeProgressRing();
    var ring = document.createElement('div');
    ring.className = 'motor-hover-ring';
    ring.innerHTML = '<svg viewBox="0 0 36 36"><circle class="motor-ring-bg" cx="18" cy="18" r="16"/><circle class="motor-ring-progress" cx="18" cy="18" r="16"/></svg>';
    document.body.appendChild(ring);

    var rect = target.getBoundingClientRect();
    var size = Math.max(rect.width, rect.height, 48) + 16;
    ring.style.position = 'fixed';
    ring.style.width = size + 'px';
    ring.style.height = size + 'px';
    ring.style.left = (rect.left + rect.width / 2 - size / 2) + 'px';
    ring.style.top = (rect.top + rect.height / 2 - size / 2) + 'px';

    target.classList.add('motor-hover-active');
    motorHover.ring = ring;
    motorHover.element = target;

    requestAnimationFrame(function () {
      ring.classList.add('animating');
    });
  }

  function removeProgressRing() {
    if (motorHover.ring) {
      motorHover.ring.remove();
      motorHover.ring = null;
    }
    if (motorHover.element) {
      motorHover.element.classList.remove('motor-hover-active');
      motorHover.element = null;
    }
  }

  function cancelMotorHover() {
    if (motorHover.timer) {
      clearTimeout(motorHover.timer);
      motorHover.timer = null;
    }
    removeProgressRing();
    motorHover.spokeAt = null;
  }

  function getMotorActionLabel(target) {
    if (target.classList.contains('card')) {
      var span = target.querySelector('span');
      return 'Opening ' + (span ? span.textContent : 'category');
    }
    if (target.classList.contains('product-card') || target.closest('.product-card')) {
      return 'Opening product';
    }
    if (target.classList.contains('btn-add-cart') || target.id === 'modalAddCart' || target.id === 'productAddCart') {
      return 'Adding to cart';
    }
    if (target.id === 'searchBtn') return 'Searching';
    if (target.closest('nav li')) {
      var navText = target.closest('nav li').childNodes[0];
      if (navText && navText.textContent) {
        return 'Opening ' + navText.textContent.trim();
      }
    }
    return 'Activating';
  }

  function activateMotorTarget(target) {
    var label = getMotorActionLabel(target);

    if (state.accessibilityMode === 'visual' || state.accessibilityMode === 'motor') {
      notify(label);
    }

    if (target.classList.contains('card')) {
      var filterKey = target.getAttribute('data-filter');
      var pageUrl = categoryPageUrl(filterKey);
      if (pageUrl && ['Men', 'Women', 'Kids', 'New Arrivals', 'Sale'].indexOf(filterKey) !== -1) {
        window.location.href = pageUrl;
        return;
      }
      applyFilter(filterKey, true);
      return;
    }

    if (target.tagName === 'LI' && target.closest('nav')) {
      var navLabel = target.childNodes[0] ? target.childNodes[0].textContent.trim() : '';
      var navUrl = categoryPageUrl(navLabel);
      if (navUrl) {
        window.location.href = navUrl;
        return;
      }
    }

    if (target.classList.contains('mega') || target.closest('.mega p')) {
      var p = target.closest('.mega p') || target;
      var subText = p.textContent.trim();
      var subFilter = resolveFilter(subText) || { type: 'subcategory', value: subText, label: subText };
      state.activeFilter = subFilter;
      state.searchQuery = '';
      var searchInput = document.getElementById('searchInput');
      if (searchInput) searchInput.value = '';
      updateProductsUI();
      var section = document.getElementById('productsSection');
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      notify('Showing ' + subText + ' products.');
      return;
    }

    target.click();
  }

  function handleMotorMouseOver(e) {
    if (!isMotorModeActive()) return;

    var target = findMotorTarget(e.target);
    if (!target) {
      cancelMotorHover();
      return;
    }

    if (motorHover.element === target && motorHover.timer) return;

    cancelMotorHover();

    if (state.accessibilityMode === 'visual' || state.accessibilityMode === 'motor') {
      var hoverText = '';
      if (target.classList.contains('card')) {
        var span = target.querySelector('span');
        hoverText = span ? span.textContent : '';
      } else if (target.classList.contains('product-card')) {
        var h3 = target.querySelector('h3');
        var price = target.querySelector('.product-price');
        var cat = target.querySelector('.product-category');
        hoverText = (h3 ? h3.textContent : '') + '. ' +
          (price ? price.textContent : '') + '. ' +
          (cat ? cat.textContent : '');
      }
      if (hoverText && motorHover.spokeAt !== target) {
        motorHover.spokeAt = target;
        speak(hoverText);
      }
    }

    createProgressRing(target);
    motorHover.timer = setTimeout(function () {
      motorHover.timer = null;
      removeProgressRing();
      activateMotorTarget(target);
    }, HOVER_CLICK_DURATION);
  }

  function handleMotorMouseOut(e) {
    if (!isMotorModeActive()) return;
    var target = findMotorTarget(e.target);
    var related = findMotorTarget(e.relatedTarget);
    if (target && target === related) return;
    cancelMotorHover();
  }

  var motorHoverInitialized = false;

  function initMotorHoverClick() {
    if (!isMotorModeActive()) {
      cancelMotorHover();
      return;
    }
    if (motorHoverInitialized) return;
    motorHoverInitialized = true;
    document.addEventListener('mouseover', handleMotorMouseOver, true);
    document.addEventListener('mouseout', handleMotorMouseOut, true);
  }

  /* ---------- Hero carousel ---------- */

  function initCarousel() {
    var slides = document.querySelectorAll('.slide');
    if (!slides.length) return;
    var i = 0;
    setInterval(function () {
      slides[i].classList.remove('active');
      i = (i + 1) % slides.length;
      slides[i].classList.add('active');
    }, 4000);
  }

  /* ---------- Mega menu viewport positioning ---------- */

  function positionMegaMenu(li) {
    var mega = li.querySelector('.mega');
    if (!mega) return;
    mega.classList.remove('mega-right');
    mega.style.left = '0';
    mega.style.right = 'auto';

    var liRect = li.getBoundingClientRect();
    var megaWidth = mega.offsetWidth;
    var viewportWidth = window.innerWidth;

    if (liRect.left + megaWidth > viewportWidth - 12) {
      mega.classList.add('mega-right');
    }
    if (liRect.left < 12) {
      mega.classList.remove('mega-right');
      mega.style.left = '0';
    }
  }

  function initMegaMenus() {
    document.querySelectorAll('nav > ul > li').forEach(function (li) {
      li.addEventListener('mouseenter', function () {
        positionMegaMenu(li);
      });

      var label = li.childNodes[0] ? li.childNodes[0].textContent.trim() : '';
      var pageUrl = categoryPageUrl(label);
      if (pageUrl) {
        li.style.cursor = 'pointer';
        li.addEventListener('click', function (e) {
          if (e.target.closest('.mega')) return;
          window.location.href = pageUrl;
        });
      }

      li.querySelectorAll('.mega p').forEach(function (p) {
        p.addEventListener('click', function (e) {
          e.stopPropagation();
          var subText = p.textContent.trim();
          var subFilter = null;
          Object.keys(FILTER_MAP).forEach(function (key) {
            if (FILTER_MAP[key].value === subText || key === subText) {
              subFilter = FILTER_MAP[key];
            }
          });
          if (!subFilter) {
            subFilter = { type: 'subcategory', value: subText, label: subText };
          }
          if (state.pageType === 'home' || state.pageType === 'category') {
            state.activeFilter = subFilter;
            state.searchQuery = '';
            var searchInput = document.getElementById('searchInput');
            if (searchInput) searchInput.value = '';
            var searchResults = document.getElementById('searchResults');
            if (searchResults) searchResults.textContent = '';
            updateProductsUI();
            var section = document.getElementById('productsSection');
            if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            notify('Showing ' + subText + ' products.');
          } else {
            window.location.href = getBasePath() + 'index.html';
          }
        });
      });
    });
  }

  /* ---------- Hero & category interactions ---------- */

  function initInteractions() {
    document.querySelectorAll('.overlay button[data-filter]').forEach(function (btn) {
      btn.onclick = function () {
        var filterKey = btn.getAttribute('data-filter');
        var pageUrl = categoryPageUrl(filterKey);
        if (pageUrl) {
          window.location.href = pageUrl;
          return;
        }
        applyFilter(filterKey, true);
        notify('Showing ' + filterKey + ' products.');
      };
    });

    document.querySelectorAll('#categoryCards .card').forEach(function (card) {
      var filterKey = card.getAttribute('data-filter');

      card.onclick = function () {
        var pageUrl = categoryPageUrl(filterKey);
        if (pageUrl && ['Men', 'Women', 'Kids', 'New Arrivals', 'Sale'].indexOf(filterKey) !== -1) {
          window.location.href = pageUrl;
          return;
        }
        document.getElementById('searchInput').value = '';
        state.searchQuery = '';
        document.getElementById('searchResults').textContent = '';
        applyFilter(filterKey, true);
        notify('Showing ' + filterKey + ' products.');
      };

      card.addEventListener('mouseenter', function () {
        var name = (card.querySelector('span') || {}).textContent || filterKey;
        speakOnceOnHover(card, name);
      });
      card.addEventListener('mouseleave', clearHoverSpeech);
    });

    document.querySelectorAll('.logo').forEach(function (logo) {
      logo.style.cursor = 'pointer';
      logo.onclick = function () {
        window.location.href = getBasePath() + 'index.html';
      };
    });
  }

  function initNavLinks() {
    document.querySelectorAll('[data-nav-category]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var cat = el.getAttribute('data-nav-category');
        var url = categoryPageUrl(cat);
        if (url) window.location.href = url;
      });
    });
  }

  /* ---------- Boot ---------- */

  function init() {
    detectPageConfig();
    loadState();
    normalizeCart();
    normalizeWishlist();
    updateCartCount();
    updateWishlistCount();
    ensureCollectionPanels();
    initPopups();
    initProductModal();
    initProductPage();
    initCollectionPanelActions();
    initHeaderIcons();
    initKeyboardShortcuts();
    initMegaMenus();
    initNavLinks();
    initReadAloud();
    initAuth();
    initAssistant();
    initSearch();
    initCarousel();
    initCheckoutPage();
    renderConfirmationPage();
    initTrackingPage();
    loadProducts().then(function () {
      refreshCartSnapshots();
      refreshWishlistSnapshots();
      applyAccessibilityMode();
      initInteractions();
      syncWishlistUI();
      syncCartUI();
      renderConfirmationPage();
      renderTrackingPage();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
