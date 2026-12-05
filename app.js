/**
 * Fuel Forge — Interactive Menu Filtering, Combo Detail Modal, Order Bag & WhatsApp Checkout
 */
(() => {
  'use strict';

  const MENU = window.FUEL_FORGE_MENU || [];
  const CONFIG = window.FUEL_FORGE_CONFIG || {};
  const STORAGE_KEY = 'fuelforge_order_bag_v1';

  const menuById = new Map(MENU.map((item) => [item.id, item]));
  let cart = loadCart();
  let activeDetailId = null;

  // DOM References
  const filterButtons = Array.from(document.querySelectorAll('.filter-tab'));
  const menuGroups = Array.from(document.querySelectorAll('.menu-group'));
  const headerBagCount = document.getElementById('header-bag-count');
  const openBagBtn = document.getElementById('open-bag-btn');
  const floatingBagBar = document.getElementById('floating-bag-bar');
  const floatingBagSummary = document.getElementById('floating-bag-summary');
  const floatingBagSavings = document.getElementById('floating-bag-savings');
  const floatingOpenBagBtn = document.getElementById('floating-open-bag-btn');

  // Order Bag Dialog
  const orderDialog = document.getElementById('order-dialog');
  const bagEmptyState = document.getElementById('bag-empty-state');
  const bagFilledState = document.getElementById('bag-filled-state');
  const bagItemsList = document.getElementById('bag-items-list');
  const bagRegularPrice = document.getElementById('bag-regular-price');
  const bagTotalPrice = document.getElementById('bag-total-price');
  const bagTotalSavings = document.getElementById('bag-total-savings');
  const whatsappForm = document.getElementById('whatsapp-order-form');
  const copyOrderBtn = document.getElementById('copy-order-btn');
  const clearBagBtn = document.getElementById('clear-bag-btn');

  // Combo Detail Dialog
  const comboDetailDialog = document.getElementById('combo-detail-dialog');
  const detailImageWebp = document.getElementById('detail-image-webp');
  const detailImageJpg = document.getElementById('detail-image-jpg');
  const detailNumberBadge = document.getElementById('detail-number-badge');
  const detailCategoryLabel = document.getElementById('detail-category-label');
  const detailBadge = document.getElementById('detail-badge');
  const detailName = document.getElementById('detail-name');
  const detailDescription = document.getElementById('detail-description');
  const detailItemsHeading = document.getElementById('detail-items-heading');
  const detailItemsList = document.getElementById('detail-items-list');
  const detailOriginalPrice = document.getElementById('detail-original-price');
  const detailPriceLabel = document.getElementById('detail-price-label');
  const detailOfferPrice = document.getElementById('detail-offer-price');
  const detailUnit = document.getElementById('detail-unit');
  const detailCartControls = document.getElementById('detail-cart-controls');
  const detailWhatsappLink = document.getElementById('detail-whatsapp-link');

  // Contact, Location & Announcements
  const copyInstaBtn = document.getElementById('copy-insta-btn');
  const copyAddressBtn = document.getElementById('copy-address-btn');
  const shareLocationBtn = document.getElementById('share-location-btn');
  const customerLocationInput = document.getElementById('customer-location');
  const locationStatusEl = document.getElementById('location-status');
  const previewLocationLink = document.getElementById('preview-location-link');
  const announcer = document.getElementById('status-announcer');

  function formatINR(amount) {
    return `₹${amount.toLocaleString('en-IN')}`;
  }

  function announce(message) {
    if (!announcer) return;
    announcer.textContent = '';
    window.setTimeout(() => {
      announcer.textContent = message;
    }, 30);
  }

  function loadCart() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      const clean = {};
      for (const [idStr, qty] of Object.entries(parsed)) {
        const id = Number(idStr);
        if (menuById.has(id) && Number.isInteger(qty) && qty > 0 && qty <= 50) {
          clean[id] = qty;
        }
      }
      return clean;
    } catch {
      return {};
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  function getTotals() {
    let totalItems = 0;
    let totalOffer = 0;
    let totalOriginal = 0;

    for (const [idStr, qty] of Object.entries(cart)) {
      const item = menuById.get(Number(idStr));
      if (!item || qty <= 0) continue;
      const regularUnit = item.originalPrice != null ? item.originalPrice : item.offerPrice;
      totalItems += qty;
      totalOffer += item.offerPrice * qty;
      totalOriginal += regularUnit * qty;
    }

    return {
      totalItems,
      totalOffer,
      totalOriginal,
      totalSavings: Math.max(0, totalOriginal - totalOffer),
    };
  }

  /**
   * Builds a shared Add button or quantity stepper (- qty +) for any menu item.
   */
  function createQtyControlElement(item, qty, addLabelText) {
    if (qty === 0) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn-add-item';
      addBtn.dataset.action = 'add';
      addBtn.dataset.id = String(item.id);
      addBtn.textContent = addLabelText || 'Add ';
      if (!addLabelText) {
        const sr = document.createElement('span');
        sr.className = 'visually-hidden';
        sr.textContent = item.name;
        addBtn.appendChild(sr);
      }
      return addBtn;
    }

    const stepper = document.createElement('div');
    stepper.className = 'qty-stepper';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'qty-btn';
    decBtn.dataset.action = 'dec';
    decBtn.dataset.id = String(item.id);
    decBtn.setAttribute('aria-label', `Decrease quantity of ${item.name}`);
    decBtn.textContent = '−';

    const qtySpan = document.createElement('span');
    qtySpan.className = 'qty-val';
    qtySpan.setAttribute('aria-label', `Quantity ${qty}`);
    qtySpan.textContent = String(qty);

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'qty-btn';
    incBtn.dataset.action = 'inc';
    incBtn.dataset.id = String(item.id);
    incBtn.setAttribute('aria-label', `Increase quantity of ${item.name}`);
    incBtn.textContent = '+';

    stepper.append(decBtn, qtySpan, incBtn);
    return stepper;
  }

  function setItemQuantity(id, nextQty) {
    const item = menuById.get(id);
    if (!item) return;

    if (nextQty <= 0) {
      delete cart[id];
      announce(`Removed ${item.name} from order bag.`);
    } else {
      cart[id] = Math.min(50, nextQty);
      announce(`${item.name} quantity set to ${cart[id]}.`);
    }

    saveCart();
    renderAll();
  }

  function renderCardControls() {
    const controlContainers = document.querySelectorAll('[data-controls-for]');
    for (const container of controlContainers) {
      const id = Number(container.getAttribute('data-controls-for'));
      const item = menuById.get(id);
      if (!item) continue;
      container.textContent = '';
      container.appendChild(createQtyControlElement(item, cart[id] || 0));
    }
  }

  function renderActiveDetailModalControls() {
    if (!comboDetailDialog || !comboDetailDialog.open || activeDetailId === null) return;
    const item = menuById.get(activeDetailId);
    if (!item || !detailCartControls) return;
    const qty = cart[item.id] || 0;
    detailCartControls.textContent = '';
    detailCartControls.appendChild(createQtyControlElement(item, qty, 'Add to Order Bag'));
  }

  function renderBagSummaryAndModal() {
    const { totalItems, totalOffer, totalOriginal, totalSavings } = getTotals();

    if (headerBagCount) {
      headerBagCount.textContent = String(totalItems);
    }

    if (floatingBagBar) {
      floatingBagBar.hidden = totalItems === 0;
      if (floatingBagSummary) {
        const label = totalItems === 1 ? 'item' : 'items';
        floatingBagSummary.textContent = `${totalItems} ${label} • ${formatINR(totalOffer)}`;
      }
      if (floatingBagSavings) {
        floatingBagSavings.textContent = `Saving ${formatINR(totalSavings)} on offer prices`;
      }
    }

    if (!bagEmptyState || !bagFilledState || !bagItemsList) return;

    const hasItems = totalItems > 0;
    bagEmptyState.hidden = hasItems;
    bagFilledState.hidden = !hasItems;

    bagItemsList.textContent = '';
    if (!hasItems) return;

    for (const [idStr, qty] of Object.entries(cart)) {
      const id = Number(idStr);
      const item = menuById.get(id);
      if (!item || qty <= 0) continue;

      const li = document.createElement('li');
      li.className = 'bag-item';

      const info = document.createElement('div');
      info.className = 'bag-item-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'bag-item-name';
      nameEl.textContent = `#${item.displayNumber || item.id} ${item.name}`;

      // Show ONLY this item/combo's own included items
      const includesList = document.createElement('ul');
      includesList.className = 'bag-item-includes';
      for (const part of item.items || []) {
        const partLi = document.createElement('li');
        partLi.textContent = `${part.quantity} — ${part.name}`;
        includesList.appendChild(partLi);
      }

      const priceEl = document.createElement('div');
      priceEl.className = 'bag-item-price';
      const regularUnit = item.originalPrice != null ? item.originalPrice : item.offerPrice;
      const itemSavings = Math.max(0, (regularUnit - item.offerPrice) * qty);
      const savingsNote = itemSavings > 0 ? ` • Save ${formatINR(itemSavings)}` : '';
      priceEl.textContent = `${formatINR(item.offerPrice)} × ${qty} = ${formatINR(item.offerPrice * qty)} (${item.categoryLabel}${savingsNote})`;

      info.append(nameEl, includesList, priceEl);
      li.append(info, createQtyControlElement(item, qty));
      bagItemsList.appendChild(li);
    }

    if (bagRegularPrice) bagRegularPrice.textContent = formatINR(totalOriginal);
    if (bagTotalPrice) bagTotalPrice.textContent = formatINR(totalOffer);
    if (bagTotalSavings) bagTotalSavings.textContent = formatINR(totalSavings);
  }

  function renderAll() {
    renderCardControls();
    renderBagSummaryAndModal();
    renderActiveDetailModalControls();
  }

  function openComboDetail(id) {
    const item = menuById.get(id);
    if (!item || !comboDetailDialog) return;

    activeDetailId = id;

    if (detailImageWebp) detailImageWebp.setAttribute('srcset', item.imageWebp);
    if (detailImageJpg) {
      detailImageJpg.setAttribute('src', item.imageJpg);
      detailImageJpg.setAttribute('alt', item.imageAlt);
      detailImageJpg.setAttribute('width', String(item.width));
      detailImageJpg.setAttribute('height', String(item.height));
    }
    const displayNum = item.displayNumber || item.id;
    if (detailNumberBadge) {
      detailNumberBadge.textContent = String(displayNum);
      detailNumberBadge.setAttribute('aria-label', `Menu item ${displayNum}`);
    }
    if (detailCategoryLabel) detailCategoryLabel.textContent = item.categoryLabel;
    if (detailBadge) detailBadge.textContent = item.badge;
    if (detailName) detailName.textContent = item.name;
    if (detailDescription) detailDescription.textContent = item.description;
    if (detailItemsHeading) {
      if (item.category === 'subscription') {
        detailItemsHeading.textContent = 'Included in This Monthly Subscription';
      } else if (item.category.startsWith('single-')) {
        detailItemsHeading.textContent = 'Included in This Single Item';
      } else {
        detailItemsHeading.textContent = 'Included Items in This Combo';
      }
    }

    if (detailItemsList) {
      detailItemsList.textContent = '';
      for (const part of item.items || []) {
        const li = document.createElement('li');
        const labelSpan = document.createElement('span');
        labelSpan.textContent = part.name;
        const qtySpan = document.createElement('span');
        qtySpan.className = 'item-qty-pill';
        qtySpan.textContent = part.quantity;
        li.append(labelSpan, qtySpan);
        detailItemsList.appendChild(li);
      }
    }

    if (detailOriginalPrice) {
      detailOriginalPrice.textContent = '';
      if (item.originalPrice != null && item.originalPrice > item.offerPrice) {
        detailOriginalPrice.hidden = false;
        const sr = document.createElement('span');
        sr.className = 'visually-hidden';
        sr.textContent = 'Original price ';
        detailOriginalPrice.append(sr, document.createTextNode(formatINR(item.originalPrice)));
      } else {
        detailOriginalPrice.hidden = true;
      }
    }
    if (detailPriceLabel) {
      detailPriceLabel.textContent =
        item.originalPrice != null && item.originalPrice > item.offerPrice ? 'Just' : 'Price';
    }
    if (detailOfferPrice) detailOfferPrice.textContent = formatINR(item.offerPrice);
    if (detailUnit) detailUnit.textContent = item.unit;

    if (detailCartControls) {
      detailCartControls.textContent = '';
      detailCartControls.appendChild(
        createQtyControlElement(item, cart[item.id] || 0, 'Add to Order Bag')
      );
    }

    if (detailWhatsappLink) {
      const waNumber = CONFIG.whatsappIntl || '916300682276';
      const itemText = (item.items || [])
        .map((part) => `${part.quantity} ${part.name}`)
        .join(', ');
      const singleMsg = `Hi Fuel Forge! I would like to order #${displayNum} ${item.name} (${item.categoryLabel} — ${itemText}) at ${formatINR(item.offerPrice)}.`;
      detailWhatsappLink.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(singleMsg)}`;
    }

    if (!comboDetailDialog.open) {
      comboDetailDialog.showModal();
    }
    announce(`Showing details for ${item.name}.`);
  }

  function buildWhatsAppOrderMessage() {
    const { totalOffer, totalOriginal, totalSavings } = getTotals();
    const nameInput = document.getElementById('customer-name');
    const slotInput = document.getElementById('pickup-timing');
    const notesInput = document.getElementById('order-notes');

    const lines = ['*FUEL FORGE ORDER REQUEST*', '------------------------'];

    for (const [idStr, qty] of Object.entries(cart)) {
      const item = menuById.get(Number(idStr));
      if (!item || qty <= 0) continue;
      const includedSummary = (item.items || [])
        .map((part) => `${part.quantity} ${part.name}`)
        .join(' + ');
      lines.push(
        `• #${item.displayNumber || item.id} ${item.name} (${item.categoryLabel}) × ${qty} = ${formatINR(item.offerPrice * qty)}`
      );
      lines.push(`  Includes: ${includedSummary}`);
    }

    lines.push('------------------------');
    lines.push(`*Regular Total:* ${formatINR(totalOriginal)}`);
    lines.push(`*Total Offer Price:* ${formatINR(totalOffer)}`);
    lines.push(`*Total Savings:* ${formatINR(totalSavings)}`);

    const customerName = nameInput ? nameInput.value.trim() : '';
    const slot = slotInput ? slotInput.value : '';
    const customerLocation = customerLocationInput ? customerLocationInput.value.trim() : '';
    const notes = notesInput ? notesInput.value.trim() : '';

    if (customerName) lines.push(`*Name:* ${customerName}`);
    if (slot) lines.push(`*Timing / Plan:* ${slot}`);
    if (customerLocation) lines.push(`*Customer Location:* ${customerLocation}`);
    if (notes) lines.push(`*Notes:* ${notes}`);

    return lines.join('\n');
  }

  // Event Delegation for Inspect / Add / Increment / Decrement across cards & modals
  document.addEventListener('click', (event) => {
    const target =
      event.target instanceof Element
        ? event.target.closest('[data-action][data-id]')
        : null;
    if (!target) return;

    const id = Number(target.getAttribute('data-id'));
    const action = target.getAttribute('data-action');
    const current = cart[id] || 0;

    if (action === 'inspect') {
      openComboDetail(id);
    } else if (action === 'add' || action === 'inc') {
      setItemQuantity(id, current + 1);
    } else if (action === 'dec') {
      setItemQuantity(id, current - 1);
    }
  });

  // Category Filtering with View Transitions progressive enhancement
  function applyCategoryFilter(filter) {
    const updateDOM = () => {
      for (const btn of filterButtons) {
        const isActive = btn.dataset.filter === filter;
        btn.setAttribute('aria-pressed', String(isActive));
      }
      for (const group of menuGroups) {
        const matches = filter === 'all' || group.dataset.category === filter;
        group.hidden = !matches;
      }
    };

    const allowMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    if (allowMotion && typeof document.startViewTransition === 'function') {
      document.startViewTransition(updateDOM);
    } else {
      updateDOM();
    }

    announce(`Showing ${filter === 'all' ? 'all 28 menu items' : `${filter} items`}.`);
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      applyCategoryFilter(btn.dataset.filter || 'all');
    });
  }

  // Shared native <dialog> setup + closedby="any" fallback
  function configureDialog(dialog, onCloseCallback) {
    if (!dialog) return;

    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      if (typeof onCloseCallback === 'function') onCloseCallback();
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) {
          dialog.close();
        }
      });
    }
  }

  configureDialog(orderDialog);
  configureDialog(comboDetailDialog, () => {
    activeDetailId = null;
  });

  function openOrderDialog() {
    if (!orderDialog || orderDialog.open) return;
    renderBagSummaryAndModal();
    orderDialog.showModal();
  }

  if (openBagBtn) openBagBtn.addEventListener('click', openOrderDialog);
  if (floatingOpenBagBtn) floatingOpenBagBtn.addEventListener('click', openOrderDialog);

  // WhatsApp Form Submission
  if (whatsappForm) {
    whatsappForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const { totalItems } = getTotals();
      if (totalItems === 0) {
        announce('Please add at least one item before sending an order.');
        return;
      }
      const message = buildWhatsAppOrderMessage();
      const waNumber = CONFIG.whatsappIntl || '916300682276';
      const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      announce('Opening WhatsApp with your Fuel Forge order details.');
    });
  }

  async function copyTextWithFeedback(text, button, defaultLabel, successMessage) {
    try {
      await navigator.clipboard.writeText(text);
      if (button) {
        button.textContent = 'Copied!';
        window.setTimeout(() => {
          button.textContent = defaultLabel;
        }, 2000);
      }
      announce(successMessage);
    } catch {
      announce('Copy failed. Please select and copy manually.');
    }
  }

  if (copyOrderBtn) {
    copyOrderBtn.addEventListener('click', () => {
      const { totalItems } = getTotals();
      if (totalItems === 0) return;
      copyTextWithFeedback(
        buildWhatsAppOrderMessage(),
        copyOrderBtn,
        'Copy Order Text',
        'Order summary copied to clipboard.'
      );
    });
  }

  if (clearBagBtn) {
    clearBagBtn.addEventListener('click', () => {
      cart = {};
      saveCart();
      renderAll();
      announce('Order bag cleared.');
    });
  }

  if (copyInstaBtn) {
    copyInstaBtn.addEventListener('click', () => {
      copyTextWithFeedback(
        CONFIG.instagramHandle || '@fuel_forge',
        copyInstaBtn,
        'Copy @fuel_forge',
        'Instagram handle @fuel_forge copied to clipboard.'
      );
    });
  }

  if (copyAddressBtn) {
    copyAddressBtn.addEventListener('click', () => {
      copyTextWithFeedback(
        CONFIG.locationText ||
          'BVS Girls High School, Opposite to Future Fitness Gym, Stonehousepeta, Nearby Lord Ganesha Temple',
        copyAddressBtn,
        'Copy Address',
        'Fuel Forge location address copied to clipboard.'
      );
    });
  }

  function setLocationStatus(message, isError = false, mapUrl = '') {
    if (locationStatusEl) {
      locationStatusEl.textContent = message;
      if (isError) {
        locationStatusEl.setAttribute('data-state', 'error');
      } else {
        locationStatusEl.removeAttribute('data-state');
      }
    }
    if (previewLocationLink) {
      if (mapUrl) {
        previewLocationLink.href = mapUrl;
        previewLocationLink.hidden = false;
      } else {
        previewLocationLink.hidden = true;
      }
    }
  }

  if (shareLocationBtn) {
    shareLocationBtn.addEventListener('click', () => {
      if (!('geolocation' in navigator)) {
        setLocationStatus(
          'GPS is unavailable in this browser — please type your address or landmark above.',
          true
        );
        return;
      }
      shareLocationBtn.disabled = true;
      setLocationStatus('Detecting your current location...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          shareLocationBtn.disabled = false;
          const lat = pos.coords.latitude.toFixed(6);
          const lng = pos.coords.longitude.toFixed(6);
          const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
          if (customerLocationInput) customerLocationInput.value = mapsUrl;
          const acc = Math.round(pos.coords.accuracy || 0);
          const accText = acc > 0 ? ` (±${acc}m)` : '';
          setLocationStatus(`✓ Location pin attached${accText}. Ready to send on WhatsApp.`, false, mapsUrl);
          announce('Current GPS location attached to your order.');
        },
        (err) => {
          shareLocationBtn.disabled = false;
          const reason =
            err && err.code === 1
              ? 'Location permission was denied — please type your address or landmark above.'
              : 'Could not detect GPS location — please type your address or landmark above.';
          setLocationStatus(reason, true);
          announce(reason);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }

  if (customerLocationInput) {
    customerLocationInput.addEventListener('input', () => {
      const val = customerLocationInput.value.trim();
      if (!val) {
        setLocationStatus('');
      } else if (val.startsWith('https://maps.google.com/') || val.startsWith('https://www.google.com/maps')) {
        setLocationStatus('✓ Map link attached to your order.', false, val);
      } else {
        setLocationStatus('✓ Delivery landmark / address will be sent with your order.');
      }
    });
  }

  // Fallback Scroll Reveal only when CSS scroll-driven view() timeline isn't supported
  // and user prefers no reduced motion.
  if (
    !CSS.supports('(animation-timeline: view()) and (animation-range: entry)') &&
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
    'IntersectionObserver' in window
  ) {
    const cards = Array.from(document.querySelectorAll('.reveal-on-scroll'));
    for (const card of cards) {
      card.classList.add('js-reveal-pending');
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove('js-reveal-pending');
            entry.target.classList.add('js-reveal-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );
    for (const card of cards) {
      observer.observe(card);
    }
  }

  // Initial Render
  renderAll();
})();
