import { initThemeAndNav } from './theme.js';

const PRODUCTS_API_URL = 'https://script.google.com/macros/s/AKfycbw4_YAPusT5w7dvdMUqifs1iTLOt2tsbLlZZRmeEduCYVBr6RNs06W5FKVpKgeorg6YXw/exec';
const PROJECTS_API_URL = 'https://script.google.com/macros/s/AKfycby71CoQ0IjRO9jCnSRUr_MQRJTpA5Pz85HwrdXfWoWZ90OCbib4-vM0S52X1FtR0NpwLg/exec';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(value, fallback = '#') {
  const str = String(value || '').trim();
  if (!str) return fallback;
  if (str.startsWith('/') || str.startsWith('https://') || str.startsWith('http://')) {
    return str;
  }
  return fallback;
}

function hideLoader() {
  const loader = document.getElementById('loader');
  if (loader) {
    loader.classList.add('d-none');
    loader.style.setProperty('display', 'none', 'important');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  initThemeAndNav();

  const urlParams = new URLSearchParams(window.location.search);

  // Clear only API cache keys so local user data (e.g. /todo/ tasks and theme) is never wiped.
  if (urlParams.get('clearCache') === 'true') {
    try {
      await Promise.all([
        fetch(PRODUCTS_API_URL + '?clearCache=true'),
        fetch(PROJECTS_API_URL + '?clearCache=true')
      ]);
      localStorage.removeItem('data_products');
      localStorage.removeItem('data_projects');
      window.location.href = window.location.origin + window.location.pathname;
      return;
    } catch (err) {
      console.error('Cache temizleme hatası:', err);
    }
  }

  const path = window.location.pathname;

  try {
    if (path.includes('products')) {
      await loadPageData('products', renderProducts);
    } else if (path.includes('projects')) {
      await loadPageData('projects', renderProjects);
    } else if (path.includes('product-detail')) {
      const productId = urlParams.get('id');
      if (productId) {
        await loadPageData('products', (allProducts) => {
          const product = allProducts.find((p) => String(p.id) === String(productId));
          if (product) {
            renderDetail(product);
          } else {
            const detailContainer = document.getElementById('product-detail-container');
            if (detailContainer) {
              detailContainer.innerHTML = '<div class="container py-5 text-center text-muted-custom">Ürün bulunamadı.</div>';
            }
          }
        });
      }
    }
  } catch (globalError) {
    console.error('Sayfa yüklenirken hata oluştu:', globalError);
  } finally {
    hideLoader();
  }
});

async function fetchSheetData(type) {
  const CACHE_KEY = `data_${type}`;
  const url = type === 'products' ? PRODUCTS_API_URL : PROJECTS_API_URL;

  try {
    const response = await fetch(url);
    const freshData = await response.json();

    if (Array.isArray(freshData)) {
      freshData.forEach((item) => {
        const rawImage = item.image || item.Image || '';
        if (typeof rawImage === 'string' && rawImage.trim() !== '') {
          item.images = rawImage.split(',').map((img) => img.trim()).filter(Boolean);
        } else {
          item.images = ['/logo-black.png'];
        }
        item.image = item.images[0] || '/logo-black.png';
      });
      localStorage.setItem(CACHE_KEY, JSON.stringify(freshData));
      return freshData;
    }
    return [];
  } catch (error) {
    console.error('API çekme hatası:', error);
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY)) || [];
    } catch (_) {
      return [];
    }
  }
}

async function loadPageData(type, renderFunction) {
  const CACHE_KEY = `data_${type}`;
  let cached = null;
  try {
    cached = localStorage.getItem(CACHE_KEY);
  } catch (_) {
    cached = null;
  }

  if (cached) {
    try {
      renderFunction(JSON.parse(cached));
      hideLoader();
    } catch (e) {
      console.warn('Önbellek verisi işlenemedi, güncel veri bekleniyor:', e);
    }
  }

  try {
    const freshData = await fetchSheetData(type);
    if (JSON.stringify(freshData) !== cached) {
      renderFunction(freshData);
    }
  } catch (error) {
    console.error('Veri işleme hatası:', error);
  } finally {
    hideLoader();
  }
}

function renderProducts(data) {
  const container = document.getElementById('product-list');
  if (!container) return;

  if (!data || data.length === 0) {
    container.innerHTML = '<div class="col-12"><div class="surface-card p-5 text-center text-muted-custom">Henüz listelenecek ürün bulunamadı.</div></div>';
    return;
  }

  let html = '';
  data.forEach((item) => {
    const pImages = item.images && item.images.length > 0 ? item.images : [item.image || '/logo-black.png'];
    const imgSrc = escapeHtml(safeUrl(pImages[0], '/logo-black.png'));
    const title = escapeHtml(item.title || 'İsimsiz Ürün');
    const desc = escapeHtml(item.description || item.detail || '');
    const price = escapeHtml(item.price || 0);
    const idParam = encodeURIComponent(String(item.id ?? ''));

    html += `
    <div class="col-md-4 col-sm-6 mb-4">
      <a href="/product-detail.html?id=${idParam}" class="text-decoration-none d-block h-100">
        <div class="surface-card hover-lift h-100 overflow-hidden d-flex flex-column">
          <div class="bg-body-tertiary" style="height: 210px; overflow: hidden;">
            <img src="${imgSrc}" class="w-100 h-100"
                 style="object-fit: cover; cursor: pointer;"
                 alt="${title}"
                 onerror="this.onerror=null; this.src='/logo-black.png';" />
          </div>
          <div class="p-4 d-flex flex-column flex-grow-1">
            <h5 class="fw-bold mb-2">${title}</h5>
            <p class="text-muted-custom small flex-grow-1 mb-3">${desc}</p>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top" style="border-color: var(--border) !important;">
              <span class="fs-5 fw-bold text-accent">${price} ₺</span>
              <span class="small fw-semibold text-secondary-custom">İncele <i class="bi bi-arrow-right"></i></span>
            </div>
          </div>
        </div>
      </a>
    </div>`;
  });
  container.innerHTML = html;
}

function renderProjects(data) {
  const container = document.getElementById('project-list');
  if (!container) return;

  if (!data || data.length === 0) {
    container.innerHTML = '<div class="col-12"><div class="surface-card p-5 text-center text-muted-custom">Henüz listelenecek proje bulunamadı.</div></div>';
    return;
  }

  let html = '';
  data.forEach((item) => {
    const pImages = item.images && item.images.length > 0 ? item.images : [item.image || '/logo-black.png'];
    const imgSrc = escapeHtml(safeUrl(pImages[0], '/logo-black.png'));
    const link = escapeHtml(safeUrl(item.detail, '#'));
    const title = escapeHtml(item.title || 'İsimsiz Proje');
    const desc = escapeHtml(item.description || '');

    html += `
    <div class="col-md-4 col-sm-6 mb-4">
      <a href="${link}" target="_blank" rel="noopener noreferrer" class="text-decoration-none d-block h-100">
        <div class="surface-card hover-lift h-100 overflow-hidden d-flex flex-column">
          <div class="bg-body-tertiary d-flex align-items-center justify-content-center p-3" style="height: 200px;">
            <img src="${imgSrc}" class="w-100 h-100" alt="${title}"
                 style="object-fit: contain;"
                 onerror="this.onerror=null; this.src='/logo-black.png';" />
          </div>
          <div class="p-4 d-flex flex-column flex-grow-1">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
              <h5 class="fw-bold mb-0">${title}</h5>
              <i class="bi bi-box-arrow-up-right text-muted-custom small"></i>
            </div>
            <p class="text-muted-custom small mb-0">${desc}</p>
          </div>
        </div>
      </a>
    </div>`;
  });
  container.innerHTML = html;
}

function renderDetail(p) {
  const container = document.getElementById('product-detail-container');
  if (!container) return;

  const productImages = p.images && p.images.length > 0 ? p.images : [p.image || '/logo-black.png'];
  const mainImgSrc = escapeHtml(safeUrl(productImages[0], '/logo-black.png'));
  const title = escapeHtml(p.title || 'Ürün Detayı');
  const detailText = escapeHtml(p.detail || p.description || '');
  const price = escapeHtml(p.price || 0);
  const waText = encodeURIComponent(`Merhaba, ${p.title || 'Ürün'} hakkında bilgi almak istiyorum.`);

  const thumbnailsHtml = productImages.map((imgSrc, index) => {
    const safeSrc = escapeHtml(safeUrl(imgSrc, '/logo-black.png'));
    return `
      <div class="thumbnail-container ${index === 0 ? 'active-thumbnail' : ''}" data-thumb-index="${index}" data-thumb-src="${safeSrc}">
        <img src="${safeSrc}" class="img-fluid w-100 h-100" style="object-fit: contain;" alt="${title}" onerror="this.src='/logo-black.png';" />
      </div>`;
  }).join('');

  container.innerHTML = `
    <div class="container py-5">
      <div class="mb-4">
        <a href="/products.html" class="btn-surface py-2 px-3 small">
          <i class="bi bi-arrow-left"></i> Tüm Ürünler
        </a>
      </div>
      <div class="surface-card p-4 p-md-5">
        <div class="row g-4 align-items-start">
          <div class="col-md-6">
            <div class="main-image-zoom-container mb-3" id="zoomContainer">
              <img id="main-image" src="${mainImgSrc}"
                   class="img-fluid"
                   style="max-height: 100%; width: 100%; object-fit: contain; transition: transform 0.1s ease-out;"
                   alt="${title}"
                   onerror="this.onerror=null; this.src='/logo-black.png';" />
            </div>
            <div class="thumbnail-gallery d-flex flex-wrap gap-2">
              ${thumbnailsHtml}
            </div>
          </div>
          <div class="col-md-6">
            <h1 class="fw-bold mb-3">${title}</h1>
            <p class="text-secondary-custom my-3 fs-6">${detailText}</p>
            <p class="fs-2 fw-bold text-accent mb-4">${price} ₺</p>

            <a href="https://wa.me/905422475952?text=${waText}"
               target="_blank" rel="noopener noreferrer"
               class="btn btn-success btn-lg rounded-pill px-4 shadow-sm d-inline-flex align-items-center gap-2 fw-semibold">
               <i class="bi bi-whatsapp"></i> WhatsApp ile Bilgi Al
            </a>
          </div>
        </div>
      </div>
    </div>`;

  const zoomContainer = document.getElementById('zoomContainer');
  const mainImage = document.getElementById('main-image');
  if (zoomContainer && mainImage) {
    zoomContainer.addEventListener('mousemove', (e) => {
      const x = (e.offsetX / zoomContainer.offsetWidth) * 100;
      const y = (e.offsetY / zoomContainer.offsetHeight) * 100;
      mainImage.style.transformOrigin = `${x}% ${y}%`;
      mainImage.style.transform = 'scale(2)';
    });
    zoomContainer.addEventListener('mouseleave', () => {
      mainImage.style.transform = 'scale(1)';
      mainImage.style.transformOrigin = 'center center';
    });
  }

  container.querySelectorAll('.thumbnail-container').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      const src = thumb.getAttribute('data-thumb-src');
      if (mainImage && src) mainImage.src = src;
      container.querySelectorAll('.thumbnail-container').forEach((el) => el.classList.remove('active-thumbnail'));
      thumb.classList.add('active-thumbnail');
    });
  });
}
