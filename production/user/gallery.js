const USER_API_URL = window.APP_CONFIG?.USER_API_URL || "https://petal-user-api.example.com";
const ADMIN_API_URL = window.APP_CONFIG?.ADMIN_API_URL || "https://petal-admin-api.example.com";

const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');

if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
        const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
        menuToggle.setAttribute('aria-expanded', String(!isOpen));
        mainNav.classList.toggle('open', !isOpen);
    });

    document.querySelectorAll('.main-nav a').forEach((link) => {
        link.addEventListener('click', () => {
            menuToggle.setAttribute('aria-expanded', 'false');
            mainNav.classList.remove('open');
        });
    });
}

const fallbackFlowers = [
    ['Pink Garden Rose','$68','https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=700&q=88','1 single pink rose stem','Garden roses symbolize grace and affection.','Anniversaries and romantic gifts.','Pair one rose with eucalyptus in a slim vase.','#f4cbd3','#b84d67'],
    ['Golden Sunflower','$48','https://images.unsplash.com/photo-1597848212624-a19eb35e2651?auto=format&fit=crop&w=700&q=88','Single sunflower stem','Sunflowers symbolize joy and devotion.','Summer tables and cheerful gifts.','Place alone in a clear or amber vase.','#e8dfb5','#4f6752'],
    ['White Peony','$82','https://images.unsplash.com/photo-1562690868-60bbe7293e94?auto=format&fit=crop&w=700&q=88','Single white peony stem','Peonies represent prosperity and romance.','Bridal flowers and spring celebrations.','Let one bloom stand on its own.','#eee9df','#9da99a'],
    ['Red Rose','$74','https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=700&q=88','Single red rose stem','Red roses symbolize enduring love.','Valentine’s Day and anniversaries.','Use a narrow vase with dark leaves.','#ded2c3','#9a3f42'],
    ['Pink Tulip','$52','https://images.unsplash.com/photo-1523437237164-d442d57cc3c9?auto=format&fit=crop&w=700&q=88','1 single pink tulip stem','Tulips are a spring icon.','Tables and get-well gifts.','Place in a simple glass vase.','#f2c7cb','#65745a'],
    ['Blush Peony','$88','https://images.unsplash.com/photo-1487070183336-b863922373d4?auto=format&fit=crop&w=700&q=88','1 single blush peony stem','Peonies symbolize honor and happiness.','Weddings and birthdays.','Pair with soft trailing greenery.','#f1d9df','#c97a8b'],
    ['Pink Orchid','$70','images/petal4.jpg','Single pink orchid stem','Orchids symbolize rare elegance.','Homes and hospitality spaces.','Display in a neutral stone vase.','#d7cfd3','#8c6578'],
    ['Pink Gerbera Daisy','$38','https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=700&q=88','1 single pink gerbera stem','Gerberas symbolize cheerfulness.','Thank-you gifts and bedrooms.','Set one bloom in a bright ceramic vase.','#f7dfe1','#b76b78'],
    ['Pink Carnation','$46','https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=700&q=88','Single pink carnation stem','Carnations represent admiration.','Mother’s Day and thoughtful gifts.','Let the textured bloom stand alone.','#edd3da','#a95772'],
    ['Mixed Spring Stem','$64','https://images.unsplash.com/photo-1469259943454-aa100abba749?auto=format&fit=crop&w=700&q=88','Single mixed spring stem','Seasonal stems reflect garden traditions.','Housewarming and everyday hosting.','Use a low vase and soft natural light.','#dce0cf','#718064'],
    ['Lavender Stem','$36','https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=700&q=88','1 single lavender stem','Lavender has ancient fragrance traditions.','Bedrooms and garden gifts.','Keep it simple in a small vase.','#ddd3e1','#715d79'],
    ['White Calla Lily','$76','https://images.unsplash.com/photo-1508610048659-a06b669e3321?auto=format&fit=crop&w=700&q=88','1 single calla lily stem','Calla lilies symbolize graceful beauty.','Modern weddings and formal gifts.','Arrange one stem in a tall vase.','#ece7de','#9f9b8d'],
    ['Pink Hydrangea','$58','https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=700&q=88','Single hydrangea bloom','Hydrangeas bring soft garden color.','Porches and housewarming gifts.','Display one bloom in a wide bowl.','#d8d1df','#87708e'],
    ['Wildflower Stem','$54','https://images.unsplash.com/photo-1469259943454-aa100abba749?auto=format&fit=crop&w=700&q=88','Single seasonal wildflower','Wildflowers evoke seasonal meadows.','Picnics and relaxed celebrations.','Use a natural glass bottle.','#d9d2b9','#7b8060'],
    ['Red Tulip','$44','https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=700&q=88','Single red tulip stem','Red tulips symbolize passionate love.','Bold gifts and festive tables.','Use a clean, clear vase.','#e6c1c2','#9c4144']
];

let flowers = fallbackFlowers;

const gallery = document.querySelector('.gallery-grid');
const cart = new Map();
const favorites = new Set();
let loadedCount = 0;
let isLoadingFlowers = false;

function priceNumber(price) {
    return Number(String(price).replace('$', ''));
}

function flowerId(flower) {
    return flower[9] || flower[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function flowerStock(flower) {
    const stock = Number(flower[10]);
    return flower[10] !== undefined && Number.isSafeInteger(stock) && stock >= 0 ? stock : null;
}

function addFlowerToCart(flower) {
    const [name, price, image] = flower;
    const id = flowerId(flower);
    const stock = flowerStock(flower);
    const existing = cart.get(id);
    if (stock !== null && (existing?.quantity || 0) >= stock) {
        updateCart();
        return;
    }

    if (existing) {
        existing.quantity++;
        existing.stock = stock;
    } else {
        cart.set(id, { id, name, price: priceNumber(price), image, stock, quantity: 1 });
    }
    updateCart();
}

function cartTotal() {
    return [...cart.values()].reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function updateCart() {
    const items = [...cart.values()];
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    const total = cartTotal();

    document.querySelector('.cart-count').textContent = count;
    document.querySelector('.cart-total strong').textContent = `$${total.toFixed(2)}`;

    document.querySelector('.cart-items').innerHTML = items.length ? items.map((item) => `
        <article class="cart-item" data-id="${item.id}">
            <img src="${item.image}" alt="${item.name}">
            <div class="cart-item-copy"><h3>${item.name}</h3><span>$${(item.price * item.quantity).toFixed(2)}</span></div>
            <div class="quantity-control">
                <button type="button" data-action="decrease" aria-label="Reduce ${item.name} quantity">−</button>
                <strong>${item.quantity}</strong>
                <button type="button" data-action="increase" aria-label="Increase ${item.name} quantity" ${item.stock !== null && item.quantity >= item.stock ? 'disabled' : ''}>+</button>
            </div>
        </article>
    `).join('') : '<p class="empty-cart">Your bag is empty.</p>';

    document.querySelectorAll('.card-add-button').forEach((button) => {
        const id = button.closest('.flower-card').dataset.productId;
        const product = flowers.find((flower) => flowerId(flower) === id);
        const stock = product ? flowerStock(product) : null;
        const quantity = cart.get(id)?.quantity || 0;
        const unavailable = stock === 0;
        const atLimit = stock !== null && quantity >= stock;
        button.disabled = unavailable || atLimit;
        button.textContent = unavailable ? 'Out of stock' : atLimit ? 'In bag' : 'Add to cart';
    });

    const modalCartButton = document.querySelector('.modal-cart-button');
    const modalProductId = modalCartButton.dataset.productId;
    if (modalProductId) {
        const product = flowers.find((flower) => flowerId(flower) === modalProductId);
        const stock = product ? flowerStock(product) : cart.get(modalProductId)?.stock ?? null;
        const quantity = cart.get(modalProductId)?.quantity || 0;
        const unavailable = stock === 0;
        const atLimit = stock !== null && quantity >= stock;
        modalCartButton.disabled = unavailable || atLimit;
        modalCartButton.textContent = unavailable ? 'Out of stock' : atLimit ? 'In bag' : 'Add to cart';
    }
}

function openModal(flower) {
    const [name, price, image, details, history, uses, inspiration, tissue, ribbon] = flower;
    document.querySelector('.modal-image').src = image;
    document.querySelector('.modal-image').alt = name;
    document.querySelector('#modal-title').textContent = name;
    document.querySelector('.modal-description').textContent = `${details} · ${price}`;
    document.querySelector('.modal-history').textContent = history;
    document.querySelector('.modal-uses').textContent = uses;
    document.querySelector('.modal-inspiration').textContent = inspiration;

    const preview = document.querySelector('.modal-packaging');
    preview.querySelector('.packaging-bouquet').src = image;
    preview.style.setProperty('--tissue-color', tissue);
    preview.style.setProperty('--ribbon-color', ribbon);

    const favoriteButton = document.querySelector('.modal-favorite-button');
    const isFavorite = favorites.has(name);
    favoriteButton.classList.toggle('saved', isFavorite);
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    const favoriteLabel = isFavorite ? 'Remove from favorites' : 'Add to favorites';
    favoriteButton.setAttribute('aria-label', favoriteLabel);
    favoriteButton.title = favoriteLabel;
    favoriteButton.innerHTML = isFavorite ? '♥ <span>Saved to favorites</span>' : '♡ <span>Add to favorites</span>';

    const cartButton = document.querySelector('.modal-cart-button');
    cartButton.dataset.productId = flowerId(flower);
    cartButton.textContent = flowerStock(flower) === 0 ? 'Out of stock' : 'Add to cart';
    cartButton.disabled = flowerStock(flower) === 0;
    cartButton.onclick = () => addFlowerToCart(flower);

    favoriteButton.onclick = () => {
        if (favorites.has(name)) {
            favorites.delete(name);
            favoriteButton.classList.remove('saved');
            favoriteButton.setAttribute('aria-pressed', 'false');
            favoriteButton.setAttribute('aria-label', 'Add to favorites');
            favoriteButton.title = 'Add to favorites';
            favoriteButton.innerHTML = '♡ <span>Add to favorites</span>';
        } else {
            favorites.add(name);
            favoriteButton.classList.add('saved');
            favoriteButton.setAttribute('aria-pressed', 'true');
            favoriteButton.setAttribute('aria-label', 'Remove from favorites');
            favoriteButton.title = 'Remove from favorites';
            favoriteButton.innerHTML = '♥ <span>Saved to favorites</span>';
        }
    };

    document.querySelector('.flower-modal').hidden = false;
    document.body.classList.add('modal-open');
}

function closeModal(selector) {
    document.querySelector(selector).hidden = true;
    document.body.classList.remove('modal-open');
}

function renderFlowers(count) {
    flowers.slice(loadedCount, loadedCount + count).forEach((flower) => {
        const [name, price, image, details] = flower;
        const stock = flowerStock(flower);
        const card = document.createElement('article');
        card.className = 'flower-card';
        card.dataset.productId = flowerId(flower);
        const singleStemNames = new Set([
            'Pink Garden Rose', 'Golden Sunflower', 'Pink Tulip', 'Blush Peony',
            'Pink Gerbera Daisy', 'Lavender Stem', 'White Calla Lily'
        ]);
        card.innerHTML = `
            <img class="${singleStemNames.has(name) ? 'single-stem-image' : ''}" src="${image}" alt="${name} single flower stem" loading="lazy">
            <div class="card-details"><h3>${name}</h3><p>${details}</p></div>
            <span class="card-stock" ${stock === 0 ? 'data-unavailable' : ''}>${stock === null ? 'Availability checked at checkout' : stock === 0 ? 'Out of stock' : `${stock} available`}</span>
            <div class="card-actions">
                <span class="card-price">${price}</span>
                <button class="card-add-button" type="button" aria-label="Add ${name} to basket" ${stock === 0 ? 'disabled' : ''}>${stock === 0 ? 'Out of stock' : 'Add to cart'}</button>
            </div>
        `;

        card.addEventListener('click', (event) => {
            const add = event.target.closest('.card-add-button');

            if (add) {
                event.preventDefault();
                event.stopPropagation();
                addFlowerToCart(flower);
            } else {
                openModal(flower);
            }
        });

        gallery.appendChild(card);
    });

    loadedCount = Math.min(loadedCount + count, flowers.length);
    if (loadedCount >= flowers.length) document.querySelector('.gallery-loader').hidden = true;
}

async function loadFlowersFromAPI() {
    if (isLoadingFlowers) return;
    isLoadingFlowers = true;
    try {
        const response = await fetch(`${ADMIN_API_URL}/api/products`);
        if (!response.ok) throw new Error('Flower API unavailable');
        const products = await response.json();
        const status = document.querySelector('.gallery-api-status');
        if (status) status.textContent = 'Live inventory';
        const updatedFlowers = products.filter(product => product.status !== 'removed').map(product => {
            const id = product.id || product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            const imageUrl = product.imageUrl
                ? new URL(product.imageUrl, `${ADMIN_API_URL}/`).href
                : 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=700&q=88';
            return [product.name, `$${Number(product.price).toFixed(2)}`, imageUrl, product.description || 'Single flower stem', 'A carefully selected flower with a meaningful story.', 'Perfect for thoughtful gifts and interior styling.', 'Display as a single stem in a simple vase.', '#ead6d8', '#a85d70', id, Number(product.stock)];
        });
        const inventoryChanged = JSON.stringify(flowers) !== JSON.stringify(updatedFlowers);
        flowers = updatedFlowers;
        let cartChanged = false;
        for (const [id, item] of cart) {
            const currentProduct = flowers.find((flower) => flowerId(flower) === id);
            if (!currentProduct) {
                cart.delete(id);
                cartChanged = true;
                continue;
            }
            const stock = flowerStock(currentProduct);
            if (item.stock !== stock) {
                item.stock = stock;
                cartChanged = true;
            }
            if (stock === 0) {
                cart.delete(id);
                cartChanged = true;
            } else if (stock !== null && item.quantity > stock) {
                item.quantity = stock;
                cartChanged = true;
            }
        }
        if (inventoryChanged) {
            const visibleCount = Math.max(10, loadedCount);
            loadedCount = 0;
            gallery.innerHTML = '';
            document.querySelector('.gallery-loader').hidden = false;
            renderFlowers(visibleCount);
        }
        if (inventoryChanged || cartChanged) updateCart();
    } catch (error) {
        const status = document.querySelector('.gallery-api-status');
        if (status) {
            status.textContent = flowers === fallbackFlowers
                ? 'Preview inventory - API offline'
                : 'Inventory temporarily unavailable - showing last checked stock';
        }
        console.error('Could not refresh flower inventory:', error);
    } finally {
        isLoadingFlowers = false;
    }
}

if (gallery) renderFlowers(10);
loadFlowersFromAPI();
setInterval(loadFlowersFromAPI, 10000);
window.addEventListener('focus', loadFlowersFromAPI);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadFlowersFromAPI();
});

const loader = document.querySelector('.gallery-loader');
if (loader && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting || isLoadingFlowers || loadedCount >= flowers.length) return;

        isLoadingFlowers = true;
        renderFlowers(5);
        window.setTimeout(() => {
            isLoadingFlowers = false;
            if (loadedCount < flowers.length && entries[0].isIntersecting) {
                const rect = loader.getBoundingClientRect();
                if (rect.top < window.innerHeight + 350) renderFlowers(5);
            }
        }, 350);
    }, { rootMargin: '350px' }).observe(loader);
}

const backToTop = document.querySelector('.back-to-top');
if (backToTop) {
    window.addEventListener('scroll', () => backToTop.classList.toggle('visible', window.scrollY > 500));
    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

const flowerModal = document.querySelector('.flower-modal');
const cartModal = document.querySelector('.cart-modal');
const checkoutModal = document.querySelector('.checkout-modal');

if (flowerModal) {
    document.querySelector('.modal-close').addEventListener('click', () => closeModal('.flower-modal'));
    flowerModal.addEventListener('click', (event) => {
        if (event.target === flowerModal) closeModal('.flower-modal');
    });
}

if (cartModal) {
    document.querySelector('.header-cart').addEventListener('click', () => {
        updateCart();
        cartModal.hidden = false;
        document.body.classList.add('modal-open');
    });

    document.querySelector('.cart-close').addEventListener('click', () => closeModal('.cart-modal'));
    cartModal.addEventListener('click', (event) => {
        if (event.target === cartModal) closeModal('.cart-modal');
    });

    document.querySelector('.cart-items').addEventListener('click', (event) => {
        const button = event.target.closest('[data-action]');
        if (!button) return;

        const itemId = button.closest('.cart-item').dataset.id;
        const item = cart.get(itemId);
        if (!item) return;
        if (button.dataset.action === 'increase') {
            if (item.stock !== null && item.quantity >= item.stock) return;
            item.quantity++;
        } else {
            item.quantity--;
        }
        if (item.quantity <= 0) cart.delete(itemId);
        updateCart();
    });
}

if (checkoutModal && cartModal) {
    document.querySelector('.checkout-button').addEventListener('click', () => {
        if (!cart.size) {
            document.querySelector('.checkout-status').textContent = 'Your bag is empty.';
            return;
        }

        const total = `$${cartTotal().toFixed(2)}`;
        document.querySelector('.checkout-total').textContent = total;
        document.querySelector('.paypal-total').textContent = total;
        document.querySelector('.payment-submit-total').textContent = total;
        cartModal.hidden = true;
        checkoutModal.hidden = false;
    });

    document.querySelector('.checkout-close').addEventListener('click', () => closeModal('.checkout-modal'));
    checkoutModal.addEventListener('click', (event) => {
        if (event.target === checkoutModal) closeModal('.checkout-modal');
    });

    document.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
        radio.addEventListener('change', () => {
            document.querySelector('.payment-card').hidden = radio.value !== 'card' || !radio.checked;
            document.querySelector('.payment-paypal').hidden = radio.value !== 'paypal' || !radio.checked;
            document.querySelector('.payment-bank').hidden = radio.value !== 'bank' || !radio.checked;
        });
    });

    document.querySelector('.paypal-button').addEventListener('click', () => {
        document.querySelector('.checkout-form').requestSubmit();
    });

    const cardForm = document.querySelector('.checkout-form');
    const cardNumberInput = cardForm.elements.cardNumber;
    const cardExpiryInput = cardForm.elements.cardExpiry;
    const cardCvcInput = cardForm.elements.cardCvc;
    const cardBrandBadge = document.querySelector('.card-brand');

    const detectCardBrand = (digits) => {
        const n6 = Number(digits.slice(0, 6));
        const n4 = Number(digits.slice(0, 4));
        const n2 = Number(digits.slice(0, 2));
        if ((n6 >= 506099 && n6 <= 506198) || (n6 >= 507865 && n6 <= 507964) || (n6 >= 650002 && n6 <= 650027)) return 'Verve';
        if (digits.startsWith('4')) return 'Visa';
        if ((n2 >= 51 && n2 <= 55) || (n4 >= 2221 && n4 <= 2720)) return 'Mastercard';
        return '';
    };

    const validCardLengths = { Visa: [13, 16, 19], Mastercard: [16], Verve: [16, 18, 19] };

    const passesLuhn = (digits) => {
        let sum = 0;
        [...digits].reverse().forEach((char, index) => {
            let value = Number(char);
            if (index % 2 === 1) {
                value *= 2;
                if (value > 9) value -= 9;
            }
            sum += value;
        });
        return sum % 10 === 0;
    };

    cardNumberInput.addEventListener('input', () => {
        const digits = cardNumberInput.value.replace(/\D/g, '').slice(0, 19);
        cardNumberInput.value = digits.replace(/(.{4})/g, '$1 ').trim();
        const brand = detectCardBrand(digits);
        cardBrandBadge.textContent = brand;
        cardBrandBadge.dataset.brand = brand.toLowerCase();
    });

    cardExpiryInput.addEventListener('input', () => {
        let digits = cardExpiryInput.value.replace(/\D/g, '').slice(0, 4);
        if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
        cardExpiryInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });

    cardCvcInput.addEventListener('input', () => {
        cardCvcInput.value = cardCvcInput.value.replace(/\D/g, '').slice(0, 3);
    });

    const validateCard = () => {
        const digits = cardNumberInput.value.replace(/\D/g, '');
        const brand = detectCardBrand(digits);
        if (!brand) return 'Enter a valid Visa, Mastercard or Verve card number.';
        if (!validCardLengths[brand].includes(digits.length) || !passesLuhn(digits)) return `That ${brand} card number is not valid.`;
        const expiry = /^(\d{2})\/(\d{2})$/.exec(cardExpiryInput.value);
        if (!expiry || Number(expiry[1]) < 1 || Number(expiry[1]) > 12) return 'Enter the expiry date as MM/YY (4 digits).';
        const now = new Date();
        const expiryYear = 2000 + Number(expiry[2]);
        if (expiryYear < now.getFullYear() || (expiryYear === now.getFullYear() && Number(expiry[1]) < now.getMonth() + 1)) return 'This card has expired.';
        if (!/^\d{3}$/.test(cardCvcInput.value)) return 'CVC must be exactly 3 digits.';
        return '';
    };

    document.querySelector('.checkout-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const method = form.querySelector('input[name="paymentMethod"]:checked').value;
        const confirmation = document.querySelector('.payment-confirmation');
        confirmation.classList.remove('is-error');
        if (method === 'card') {
            const cardError = validateCard();
            if (cardError) {
                confirmation.textContent = cardError;
                confirmation.classList.add('is-error');
                confirmation.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                return;
            }
        }
        const items = [...cart.entries()].map(([id, item]) => ({ id, quantity: item.quantity }));
        const submitButton = form.querySelector('.confirm-payment');
        submitButton.disabled = true;
        confirmation.textContent = 'Processing your payment...';

        try {
            const response = await fetch(`${USER_API_URL}/api/checkout`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    customer: { name: form.elements.checkoutName.value, email: form.elements.checkoutEmail.value, address: form.elements.checkoutAddress.value },
                    items,
                    paymentMethod: method
                })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Checkout failed.');
            confirmation.textContent = `Thank you for your order! Order ${result.orderNumber} has been received and will be processed shortly.`;
            confirmation.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            form.reset();
            cardBrandBadge.textContent = '';
            cart.clear();
            updateCart();
            await loadFlowersFromAPI();
        } catch (error) {
            confirmation.textContent = `We couldn't save your order. Please try again. ${error.message}`;
            confirmation.classList.add('is-error');
            confirmation.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            await loadFlowersFromAPI();
        } finally {
            submitButton.disabled = false;
        }
    });
}

const trackOrderModal = document.querySelector('.track-order-modal');
const trackOrderNav = document.querySelector('.track-order-nav');

if (trackOrderModal && trackOrderNav) {
    trackOrderNav.addEventListener('click', () => {
        trackOrderModal.hidden = false;
        document.body.classList.add('modal-open');
    });

    document.querySelector('.track-close').addEventListener('click', () => {
        trackOrderModal.hidden = true;
        document.body.classList.remove('modal-open');
    });

    trackOrderModal.addEventListener('click', (event) => {
        if (event.target === trackOrderModal) {
            trackOrderModal.hidden = true;
            document.body.classList.remove('modal-open');
        }
    });

    document.querySelector('.track-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const orderId = form.elements.trackOrderId.value.trim();
        const message = document.querySelector('.track-message');
        const result = document.querySelector('.track-result');

        message.textContent = 'Searching for your order...';
        message.classList.remove('is-error');

        try {
            const response = await fetch(`${USER_API_URL}/api/orders/${encodeURIComponent(orderId)}`);
            const orderData = await response.json();

            if (!response.ok) throw new Error(orderData.error || 'Order not found.');

            message.textContent = '';
            document.querySelector('#trackOrderNumber').textContent = orderData.orderNumber;
            document.querySelector('#trackCustomer').textContent = `Ordered by ${orderData.customer.name} • ${new Date(orderData.createdAt).toLocaleDateString()}`;

            const statusAliases = { confirmed: 'received', processing: 'received', shipped: 'transit' };
            const currentStatus = statusAliases[orderData.status] || orderData.status || 'received';
            const statusSteps = document.querySelectorAll('.status-step');
            statusSteps.forEach((step) => {
                const stepStatus = step.dataset.status;
                const statusOrder = { received: 0, packing: 1, transit: 2, delivered: 3 };
                step.classList.remove('completed', 'active', 'pending');
                if (statusOrder[stepStatus] <= statusOrder[currentStatus]) {
                    step.classList.add('completed');
                    if (stepStatus === currentStatus) {
                        step.classList.add('active');
                        step.setAttribute('aria-current', 'step');
                    } else {
                        step.removeAttribute('aria-current');
                    }
                } else {
                    step.classList.add('pending');
                    step.removeAttribute('aria-current');
                }
            });

            result.hidden = false;
        } catch (error) {
            message.textContent = error.message;
            message.classList.add('is-error');
            result.hidden = true;
        }
    });
}

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        document.querySelectorAll('.flower-modal,.cart-modal,.checkout-modal,.track-order-modal').forEach((modal) => modal.hidden = true);
        document.body.classList.remove('modal-open');
    }
});

updateCart();
