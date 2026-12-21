let razorpayLoaderPromise = null;

export function loadRazorpayCheckout() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (razorpayLoaderPromise) {
    return razorpayLoaderPromise;
  }

  razorpayLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay));
      existing.addEventListener('error', () => {
        razorpayLoaderPromise = null;
        reject(new Error('Failed to load Razorpay Checkout script.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else {
        razorpayLoaderPromise = null;
        reject(new Error('Razorpay Checkout did not initialize properly.'));
      }
    };
    script.onerror = () => {
      razorpayLoaderPromise = null;
      reject(new Error('Unable to reach Razorpay Checkout. Check your internet connection.'));
    };
    document.body.appendChild(script);
  });

  return razorpayLoaderPromise;
}

export function formatInrAmount(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '₹0';
  return `₹${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num)}`;
}
