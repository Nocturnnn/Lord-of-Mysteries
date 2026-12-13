const hero = document.querySelector(".hero");
const poster = hero.querySelector(".hero-poster");
const club = document.querySelector(".club");
const dialog = document.querySelector(".arcana-dialog");
const dialogImage = dialog.querySelector(".arcana-image");
const dialogSource = dialog.querySelector("source");
const dialogLabel = dialog.querySelector("#arcana-label");
const dialogMember = dialog.querySelector("#arcana-member");
const dialogDescription = dialog.querySelector(".arcana-description");
const heroCard = hero.querySelector(".tarot");
const cardEntrance = poster.querySelector(".tarot-entrance");
const cardPreview = cardEntrance.querySelector(".tarot-preview");
const foolCard = club.querySelector("#klein-moretti .club-card");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const deferredArt = club.querySelectorAll(".club-overture, .club-card-art");

let scrollFrame = null;
let scrollMetrics = null;
let previousPosterProgress;
let previousClubProgress;
let cardFlight = null;

function progressThrough(distance, length) {
  return Math.min(1, Math.max(0, distance / Math.max(1, length)));
}

function paintScroll() {
  scrollFrame = null;

  const scrollTop = window.scrollY;
  if (!scrollMetrics) {
    const heroRect = hero.getBoundingClientRect();
    const clubRect = club.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    scrollMetrics = {
      heroStart: heroRect.top + scrollTop,
      heroDistance: heroRect.height - poster.offsetHeight,
      clubStart: clubRect.top + scrollTop - viewportHeight,
      clubDistance: clubRect.height + viewportHeight,
    };
  }

  const { heroStart, heroDistance, clubStart, clubDistance } = scrollMetrics;
  const heroProgress = progressThrough(scrollTop - heroStart, heroDistance).toFixed(3);
  const clubProgress = progressThrough(scrollTop - clubStart, clubDistance).toFixed(3);

  if (heroProgress !== previousPosterProgress) {
    poster.style.setProperty("--poster-progress", heroProgress);
    previousPosterProgress = heroProgress;
  }

  if (clubProgress !== previousClubProgress) {
    club.style.setProperty("--club-progress", clubProgress);
    previousClubProgress = clubProgress;
  }
}

function queueScroll() {
  if (scrollFrame !== null || reducedMotion.matches) return;
  scrollFrame = window.requestAnimationFrame(paintScroll);
}

function invalidateScrollMetrics() {
  scrollMetrics = null;
  queueScroll();
}

function syncMotion() {
  document.documentElement.classList.toggle("motion-ready", !reducedMotion.matches);

  if (reducedMotion.matches) {
    cardFlight?.cancel();
    if (scrollFrame !== null) window.cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    previousPosterProgress = undefined;
    previousClubProgress = undefined;
    poster.style.removeProperty("--poster-progress");
    club.style.removeProperty("--club-progress");
  } else {
    invalidateScrollMetrics();
  }
}

function showCardEntrance() {
  const hash = window.location.hash;
  if (window.scrollY > 2 || (hash && hash !== "#inicio")) return;

  poster.classList.add("is-introducing-card");
  heroCard.inert = true;
  cardEntrance.hidden = false;
}

function finishCardEntrance() {
  const returnFocus = document.activeElement === cardPreview;
  cardEntrance.hidden = true;
  heroCard.inert = false;
  poster.classList.remove("is-introducing-card", "is-settling-card");

  if (returnFocus) heroCard.focus({ preventScroll: true });
}

function settleHeroCard() {
  if (cardEntrance.hidden || cardFlight) return;

  if (reducedMotion.matches || !cardPreview.animate) {
    finishCardEntrance();
    return;
  }

  const start = cardPreview.getBoundingClientRect();
  const destination = heroCard.getBoundingClientRect();
  const x = destination.left + destination.width / 2 - start.left - start.width / 2;
  const y = destination.top + destination.height / 2 - start.top - start.height / 2;
  const scaleX = destination.width / start.width;
  const scaleY = destination.height / start.height;
  const flightScale = Math.sqrt(scaleX * scaleY);
  const timing = { duration: 960, easing: "cubic-bezier(0.32, 0.22, 0.21, 1)", fill: "both" };

  poster.classList.add("is-settling-card");
  const reveal = heroCard.animate([
    { opacity: 0 },
    { opacity: 0, offset: 0.75 },
    { opacity: 1 },
  ], timing);
  const flight = cardPreview.animate([
    { transform: "none", opacity: 1 },
    {
      transform: `translate(${x * 0.9}px, ${y * 0.9 - 18}px) rotate(4deg) scale(${flightScale})`,
      opacity: 1,
      offset: 0.73,
    },
    { transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})`, opacity: 0 },
  ], timing);
  cardFlight = flight;

  const finish = () => {
    finishCardEntrance();
    reveal.cancel();
    flight.cancel();
    cardFlight = null;
  };

  flight.finished.then(finish, finish);
}

function loadArtwork(container) {
  const fallback = container.querySelector(".deferred-art");

  if (fallback) {
    const template = document.createElement("template");
    template.innerHTML = fallback.textContent;
    fallback.replaceWith(template.content);
  }

  return container.querySelector("picture");
}

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-revealed");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -5% 0px", threshold: 0.08 });

  const posterObserver = new IntersectionObserver(([entry]) => {
    poster.classList.toggle("is-offscreen", !entry.isIntersecting);
  });

  const artworkObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      loadArtwork(entry.target);
    }
  }, { rootMargin: "480px 0px" });

  for (const element of club.querySelectorAll(".club-intro, .club-grid > li")) {
    element.classList.add("reveal-on-scroll");
    revealObserver.observe(element);
  }

  for (const artwork of deferredArt) artworkObserver.observe(artwork);
  posterObserver.observe(poster);
} else {
  for (const artwork of deferredArt) loadArtwork(artwork);
}

if ("ResizeObserver" in window) {
  const scrollObserver = new ResizeObserver(invalidateScrollMetrics);
  scrollObserver.observe(hero);
  scrollObserver.observe(club);
}

function openArcana(card) {
  const picture = loadArtwork(card.querySelector(".club-card-art"));
  const image = picture.querySelector("img");

  dialogSource.srcset = picture.querySelector("source").srcset;
  dialogImage.src = image.src;
  dialogImage.alt = image.alt;
  dialogLabel.textContent = card.querySelector(".club-card-label").textContent;
  dialogMember.textContent = card.dataset.member;
  dialogDescription.textContent = card.dataset.description;

  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

function openLinkedArcana() {
  if (window.location.hash === heroCard.hash) openArcana(foolCard);
}

club.addEventListener("click", (event) => {
  const card = event.target.closest(".club-card");
  if (card) openArcana(card);
});

heroCard.addEventListener("click", (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  openArcana(foolCard);
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

poster.addEventListener("click", settleHeroCard);
window.addEventListener("scroll", () => {
  if (window.scrollY > 2) settleHeroCard();
  queueScroll();
}, { passive: true });
window.addEventListener("resize", invalidateScrollMetrics);
window.addEventListener("pageshow", invalidateScrollMetrics);
window.addEventListener("hashchange", openLinkedArcana);
reducedMotion.addEventListener("change", syncMotion);

syncMotion();
showCardEntrance();
openLinkedArcana();
