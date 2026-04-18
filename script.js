document.addEventListener('DOMContentLoaded', () => {

  /* ========================================
     1. Letter-split animation for H1
  ======================================== */
  const splitEl = document.getElementById('split-text');
  if (splitEl) {
    const text = splitEl.textContent;
    splitEl.innerHTML = text
      .split('')
      .map((char, i) => {
        const isSpace = char === ' ';
        return `<span class="split-char" aria-hidden="true" style="animation-delay:${i * 60}ms">${isSpace ? '&nbsp;' : char}</span>`;
      })
      .join('');

    // Trigger animation after a brief paint delay
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        splitEl.classList.add('animate');
      });
    });
  }

  /* ========================================
     2. Intersection Observer — scroll-in animations
  ======================================== */
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const delay = parseInt(el.dataset.delay || '0', 10);
          el.style.transitionDelay = `${delay * 110}ms`;
          el.classList.remove('anim-hidden');
          el.classList.add('anim-visible');
          observer.unobserve(el);
        }
      });
    },
    { threshold: 0.12 }
  );

  document.querySelectorAll('.anim-hidden').forEach((el) => observer.observe(el));

  /* ========================================
     3. Nav — glassmorphism on scroll
  ======================================== */
  const nav = document.getElementById('nav');
  let navTicking = false;

  const handleNavScroll = () => {
    if (!navTicking) {
      requestAnimationFrame(() => {
        if (window.scrollY > 80) {
          nav.classList.add('nav--scrolled');
        } else {
          nav.classList.remove('nav--scrolled');
        }
        navTicking = false;
      });
      navTicking = true;
    }
  };

  window.addEventListener('scroll', handleNavScroll, { passive: true });

  /* ========================================
     4. Parallax scroll — hero art + orbs
  ======================================== */
  const heroArt = document.querySelector('.hero__art');
  const orb1    = document.querySelector('.orb');
  const orb2    = document.querySelector('.orb-2');

  let scrollTicking = false;
  const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

  const handleParallax = () => {
    if (isMobile()) return;
    if (!scrollTicking) {
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (heroArt) heroArt.style.transform = `translateY(${y * 0.25}px)`;
        if (orb1)    orb1.style.transform    = `translateY(${y * 0.12}px)`;
        if (orb2)    orb2.style.transform    = `translateY(${y * -0.08}px)`;
        scrollTicking = false;
      });
      scrollTicking = true;
    }
  };

  window.addEventListener('scroll', handleParallax, { passive: true });

  /* ========================================
     5. Button ripple effect
  ======================================== */
  document.querySelectorAll('.btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const rect   = btn.getBoundingClientRect();
      const size   = Math.max(rect.width, rect.height);
      const x      = e.clientX - rect.left - size / 2;
      const y      = e.clientY - rect.top  - size / 2;

      const ripple = document.createElement('span');
      ripple.classList.add('ripple');
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
      btn.appendChild(ripple);

      ripple.addEventListener('animationend', () => ripple.remove());
    });
  });

  /* ========================================
     6. Smooth scroll for anchor links
        (backup for browsers with partial support)
  ======================================== */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  /* ========================================
     7. Active nav link highlight on scroll
  ======================================== */
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav__links a');

  const highlightNav = () => {
    const scrollMid = window.scrollY + window.innerHeight / 3;
    let current = '';

    sections.forEach((sec) => {
      if (sec.offsetTop <= scrollMid) {
        current = sec.getAttribute('id');
      }
    });

    navLinks.forEach((link) => {
      link.style.color = link.getAttribute('href') === `#${current}`
        ? 'var(--text-primary)'
        : '';
    });
  };

  window.addEventListener('scroll', highlightNav, { passive: true });
  highlightNav();

});
