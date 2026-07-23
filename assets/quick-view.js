(function () {
  'use strict';

  var BUNDLE_PRODUCT_HANDLE = 'soft-winter-jacket'; // verify against the real store handle
  var BUNDLE_COLOR_VALUE = 'black';
  var BUNDLE_SIZE_VALUE = 'medium';

  var COLOR_HEX_MAP = {
    white: '#ffffff',
    black: '#141414',
    blue: '#1e3a8a',
    navy: '#1e2a4a',
    red: '#b91c1c',
    grey: '#9ca3af',
    gray: '#9ca3af',
    green: '#146c2e',
    yellow: '#f4e409',
    pink: '#e8a0bf',
    orange: '#c2540a',
    purple: '#6b3fa0',
    brown: '#6b4226',
    beige: '#e8dcc8',
    tan: '#d2b48c',
    cream: '#f2ead6',
    silver: '#c0c0c0',
    gold: '#c9a227'
  };

  function getRoot() {
    return (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
  }

  function formatMoney(cents) {
    if (window.Shopify && typeof window.Shopify.formatMoney === 'function') {
      return window.Shopify.formatMoney(cents);
    }
    var amount = (cents / 100).toFixed(2).replace('.', ',');
    return amount + '€';
  }

  function fetchProduct(handle) {
    return fetch(getRoot() + 'products/' + handle + '.js', {
      headers: { Accept: 'application/json' }
    }).then(function (response) {
      if (!response.ok) throw new Error('Product not found (HTTP ' + response.status + '): ' + handle);
      return response.json();
    });
  }

  function addToCart(items) {
    return fetch(getRoot() + 'cart/add.js', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ items: items })
    }).then(function (response) {
      if (!response.ok) {
        return response.json().then(function (data) {
          throw new Error(data.description || 'Could not add to cart');
        });
      }
      return response.json();
    });
  }

  function refreshCartBubble() {
    var bubble = document.getElementById('cart-icon-bubble');
    if (!bubble) return;

    fetch(getRoot() + '?sections=cart-icon-bubble')
      .then(function (response) {
        return response.json();
      })
      .then(function (sections) {
        var markup = sections['cart-icon-bubble'];
        if (!markup) return;
        var doc = new DOMParser().parseFromString(markup, 'text/html');
        var updated = doc.getElementById('cart-icon-bubble');
        if (updated) bubble.innerHTML = updated.innerHTML;
      })
      .catch(function () {
      });
  }

  function getOptionValues(product, index) {
    var key = 'option' + (index + 1);
    var values = [];
    product.variants.forEach(function (variant) {
      if (variant[key] && values.indexOf(variant[key]) === -1) {
        values.push(variant[key]);
      }
    });
    return values;
  }

  function findVariant(product, selections) {
    return product.variants.filter(function (variant) {
      return selections.every(function (value, index) {
        return value == null || variant['option' + (index + 1)] === value;
      });
    })[0];
  }

  function isColorOption(name) {
    return /colou?r/i.test(name);
  }

  function isSizeOption(name) {
    return /size/i.test(name);
  }

  function optionName(option) {
    return option && typeof option === 'object' ? option.name : option;
  }

  function colorToHex(value) {
    var key = (value || '').trim().toLowerCase();
    return COLOR_HEX_MAP[key] || '#d4d4d4';
  }

  function QuickView(root) {
    this.root = root;
    this.image = root.querySelector('[data-quick-view-image]');
    this.loading = root.querySelector('[data-quick-view-loading]');
    this.content = root.querySelector('[data-quick-view-content]');
    this.title = root.querySelector('[data-quick-view-title]');
    this.price = root.querySelector('[data-quick-view-price]');
    this.description = root.querySelector('[data-quick-view-description]');
    this.optionsContainer = root.querySelector('[data-quick-view-options]');
    this.message = root.querySelector('[data-quick-view-message]');
    this.addButton = root.querySelector('[data-quick-view-add-to-cart]');
    this.addLabel = root.querySelector('[data-quick-view-add-label]');

    this.product = null;
    this.selections = [];
    this.matchedVariant = null;
    this.previouslyFocused = null;

    this.bindEvents();
  }

  QuickView.prototype.bindEvents = function () {
    var self = this;

    document.addEventListener('quick-view:open', function (event) {
      self.open(event.detail.handle, event.detail.trigger);
    });

    this.root.querySelectorAll('[data-quick-view-close]').forEach(function (element) {
      element.addEventListener('click', function () {
        self.close();
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !self.root.hidden) {
        self.close();
      }
    });

    this.addButton.addEventListener('click', function () {
      self.handleAddToCart();
    });
  };

  QuickView.prototype.open = function (handle, trigger) {
    var self = this;

    this.previouslyFocused = trigger || document.activeElement;
    this.root.hidden = false;
    document.body.classList.add('quick-view-open');

    this.loading.hidden = false;
    this.content.hidden = true;
    this.setMessage('');

    var closeButton = this.root.querySelector('.quick-view__close');
    if (closeButton) closeButton.focus();

    fetchProduct(handle)
      .then(function (product) {
        self.render(product);
      })
      .catch(function (error) {
        console.error('[Quick View] Failed to load product "' + handle + '":', error);
        self.setMessage('This product could not be loaded.', 'error');
        self.loading.hidden = true;
      });
  };

  QuickView.prototype.close = function () {
    this.root.hidden = true;
    document.body.classList.remove('quick-view-open');

    if (this.previouslyFocused && typeof this.previouslyFocused.focus === 'function') {
      this.previouslyFocused.focus();
    }
  };

  QuickView.prototype.render = function (product) {
    this.product = product;
    this.selections = product.options.map(function () {
      return null;
    });
    this.matchedVariant = product.variants.length === 1 ? product.variants[0] : null;

    if (this.matchedVariant) {
      this.selections = product.options.map(function (name, index) {
        return this.matchedVariant['option' + (index + 1)];
      }, this);
    }

    this.image.src = product.featured_image || (product.images[0] || '');
    this.image.alt = product.title;
    this.title.textContent = product.title;
    this.description.innerHTML = product.description || '';
    this.renderOptions();
    this.updatePrice();
    this.updateAddButton();

    this.loading.hidden = true;
    this.content.hidden = false;
  };

  QuickView.prototype.renderOptions = function () {
    var self = this;
    var product = this.product;

    this.optionsContainer.innerHTML = '';

    var hasRealOptions = !(product.options.length === 1 && optionName(product.options[0]) === 'Title');
    if (!hasRealOptions) return;

    product.options.forEach(function (rawName, index) {
      var name = optionName(rawName);
      var values = getOptionValues(product, index);
      var wrapper = document.createElement('div');
      wrapper.className = 'quick-view__option';

      var label = document.createElement('span');
      label.className = 'quick-view__option-label';
      label.textContent = name;
      wrapper.appendChild(label);

      if (isColorOption(name)) {
        wrapper.appendChild(self.buildSwatchList(index, values));
      } else {
        wrapper.appendChild(self.buildSelect(index, name, values));
      }

      self.optionsContainer.appendChild(wrapper);
    });
  };

  QuickView.prototype.buildSwatchList = function (index, values) {
    var self = this;
    var list = document.createElement('div');
    list.className = 'quick-view__swatch-list';

    values.forEach(function (value) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'quick-view__swatch';
      button.dataset.value = value;

      if (self.selections[index] === value) {
        button.classList.add('is-selected');
      }

      var colorBar = document.createElement('span');
      colorBar.className = 'quick-view__swatch-color';
      colorBar.style.background = colorToHex(value);

      var swatchLabel = document.createElement('span');
      swatchLabel.className = 'quick-view__swatch-label';
      swatchLabel.textContent = value;

      button.appendChild(colorBar);
      button.appendChild(swatchLabel);

      button.addEventListener('click', function () {
        self.selectOption(index, value);
      });

      list.appendChild(button);
    });

    return list;
  };

  QuickView.prototype.buildSelect = function (index, name, values) {
    var self = this;
    var wrapper = document.createElement('div');
    wrapper.className = 'quick-view__select-wrapper';

    var select = document.createElement('select');
    select.className = 'quick-view__select';
    select.setAttribute('aria-label', name);

    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Choose your ' + name.toLowerCase();
    placeholder.disabled = true;
    placeholder.selected = !this.selections[index];
    select.appendChild(placeholder);

    values.forEach(function (value) {
      var option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      option.selected = self.selections[index] === value;
      select.appendChild(option);
    });

    select.addEventListener('change', function () {
      self.selectOption(index, select.value);
    });

    var chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevron.setAttribute('class', 'quick-view__select-chevron');
    chevron.setAttribute('viewBox', '0 0 16 16');
    chevron.setAttribute('width', '14');
    chevron.setAttribute('height', '14');
    chevron.setAttribute('aria-hidden', 'true');
    chevron.innerHTML = '<path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />';

    wrapper.appendChild(select);
    wrapper.appendChild(chevron);

    return wrapper;
  };

  QuickView.prototype.selectOption = function (index, value) {
    this.selections[index] = value;
    this.matchedVariant = findVariant(this.product, this.selections);

    this.renderOptions();
    this.updatePrice();
    this.updateAddButton();
    this.setMessage('');
  };

  QuickView.prototype.updatePrice = function () {
    var cents = this.matchedVariant ? this.matchedVariant.price : this.product.price_min;
    this.price.textContent = formatMoney(cents);
  };

  QuickView.prototype.updateAddButton = function () {
    var allSelected = this.selections.every(function (value) {
      return value != null && value !== '';
    });
    var available = this.matchedVariant && this.matchedVariant.available;

    this.addButton.disabled = !(allSelected && available);

    if (allSelected && !available) {
      this.setMessage('This combination is currently unavailable.', 'error');
    }
  };

  QuickView.prototype.setMessage = function (text, type) {
    if (!text) {
      this.message.hidden = true;
      this.message.textContent = '';
      this.message.className = 'quick-view__message';
      return;
    }
    this.message.hidden = false;
    this.message.textContent = text;
    this.message.className = 'quick-view__message quick-view__message--' + (type || 'error');
  };

  QuickView.prototype.isBundleTrigger = function () {
    var product = this.product;
    var colorIndex = product.options.findIndex(function (option) {
      return isColorOption(optionName(option));
    });
    var sizeIndex = product.options.findIndex(function (option) {
      return isSizeOption(optionName(option));
    });

    if (colorIndex === -1 || sizeIndex === -1) return false;

    var color = (this.selections[colorIndex] || '').trim().toLowerCase();
    var size = (this.selections[sizeIndex] || '').trim().toLowerCase();

    return color === BUNDLE_COLOR_VALUE && size === BUNDLE_SIZE_VALUE;
  };

  QuickView.prototype.handleAddToCart = function () {
    var self = this;

    if (!this.matchedVariant || !this.matchedVariant.available) return;

    this.addButton.disabled = true;
    this.addLabel.textContent = 'Adding...';
    this.setMessage('');

    var items = [{ id: this.matchedVariant.id, quantity: 1 }];
    var addBundle = this.isBundleTrigger();

    var bundleStep = addBundle
      ? fetchProduct(BUNDLE_PRODUCT_HANDLE).then(function (bundleProduct) {
          var bundleVariant =
            bundleProduct.variants.filter(function (variant) {
              return variant.available;
            })[0] || bundleProduct.variants[0];

          if (bundleVariant) {
            items.push({ id: bundleVariant.id, quantity: 1 });
          }
        })
      : Promise.resolve();

    bundleStep
      .catch(function () {
      })
      .then(function () {
        return addToCart(items);
      })
      .then(function () {
        var successText = addBundle
          ? 'Added to cart — Soft Winter Jacket included as a free gift pairing.'
          : 'Added to cart.';
        self.setMessage(successText, 'success');
        refreshCartBubble();
      })
      .catch(function (error) {
        self.setMessage(error.message || 'Could not add to cart.', 'error');
      })
      .then(function () {
        self.addLabel.textContent = 'Add to Cart';
        self.updateAddButton();
      });
  };

  document.querySelectorAll('[data-quick-view]').forEach(function (root) {
    new QuickView(root);
  });
})();