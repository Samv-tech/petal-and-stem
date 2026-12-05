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

const petalField = document.querySelector('.petal-field');
if (petalField && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const petalCount = window.innerWidth < 700 ? 12 : 22;

    const petalPhotos = [
        'images/petal1.jpg',
        'images/petal2.jpg',
        'images/petal4.jpg'
    ];

    for (let index = 0; index < petalCount; index += 1) {
        const petal = document.createElement('img');
        petal.className = 'petal';
        if (index % 4 === 0) petal.classList.add('petal-wide');
        if (index % 5 === 0) petal.classList.add('petal-narrow');
        petal.src = petalPhotos[index % petalPhotos.length];
        petal.alt = '';
        petal.loading = 'eager';
        petal.decoding = 'async';
        petal.style.setProperty('--petal-left', `${4 + Math.random() * 92}%`);
        petal.style.setProperty('--petal-size', `${14 + Math.random() * 12}px`);
        petal.style.setProperty('--petal-delay', `${Math.random() * -14}s`);
        petal.style.setProperty('--petal-duration', `${9 + Math.random() * 8}s`);
        petal.style.setProperty('--petal-x', `${-35 + Math.random() * 70}px`);
        petalField.appendChild(petal);
    }

    const hero = document.querySelector('.hero');
    hero.addEventListener('pointermove', (event) => {
        const bounds = hero.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - 0.5;
        petalField.style.transform = `translateX(${x * 10}px)`;
    });

    hero.addEventListener('pointerleave', () => {
        petalField.style.transform = 'translateX(0)';
    });
}

const backToTop = document.querySelector('.back-to-top');
if (backToTop) {
    window.addEventListener('scroll', () => {
        backToTop.classList.toggle('visible', window.scrollY > 500);
    });

    backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
    const imageInput = contactForm.querySelector('input[name="inquiryImage"]');
    const preview = contactForm.querySelector('.inquiry-preview');
    const previewImage = preview.querySelector('img');
    const removeImage = preview.querySelector('button');

    imageInput.addEventListener('change', () => {
        const file = imageInput.files[0];
        if (!file) {
            preview.hidden = true;
            return;
        }

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            imageInput.value = '';
            preview.hidden = true;
            document.querySelector('.form-status').textContent = 'Please choose a JPG, PNG, or WebP image.';
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            imageInput.value = '';
            preview.hidden = true;
            document.querySelector('.form-status').textContent = 'The image must be smaller than 5 MB.';
            return;
        }

        previewImage.src = URL.createObjectURL(file);
        preview.hidden = false;
        document.querySelector('.form-status').textContent = `${file.name} is ready to attach.`;
    });

    removeImage.addEventListener('click', () => {
        if (previewImage.src.startsWith('blob:')) URL.revokeObjectURL(previewImage.src);
        imageInput.value = '';
        previewImage.removeAttribute('src');
        preview.hidden = true;
        document.querySelector('.form-status').textContent = 'Image removed.';
    });

    contactForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (contactForm.dataset.submitting === 'true') return;

        contactForm.dataset.submitting = 'true';
        const submitButton = contactForm.querySelector('button[type="submit"]');
        const status = document.querySelector('.form-status');
        const buttonLabel = submitButton.textContent;
        submitButton.disabled = true;
        submitButton.textContent = 'Sending...';
        status.textContent = 'Sending your inquiry...';
        const formData = new FormData(contactForm);

        try {
            const response = await fetch(`${window.APP_CONFIG?.USER_API_URL || 'https://petal-user-api.example.com'}/api/inquiries`, {
                method: 'POST',
                body: formData
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Inquiry could not be sent.');
            status.textContent = 'Thank you - your inquiry was submitted successfully.';
            contactForm.reset();
            preview.hidden = true;
            previewImage.removeAttribute('src');
        } catch (error) {
            console.error('Could not submit inquiry:', error);
            status.textContent = `We couldn't send your inquiry. Please try again. ${error.message}`;
        } finally {
            contactForm.dataset.submitting = 'false';
            submitButton.disabled = false;
            submitButton.textContent = buttonLabel;
        }
    });
}
