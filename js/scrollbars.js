const SCROLL_IDLE_MS = 900;
const HOVER_IDLE_MS = 350;
const EDGE_ZONE_PX = 18;

/** Pure thumb geometry for a vertical scrollport (clamped for overscroll). */
export function computeThumbMetrics(railHeight, clientHeight, scrollHeight, scrollTop, minSize = 28) {
  const range = scrollHeight - clientHeight;
  if (range <= 1 || railHeight < 1 || scrollHeight <= 0) {
    return { visible: false, size: 0, travel: 0, position: 0, range: 0 };
  }
  const size = Math.min(railHeight, Math.max(minSize, (railHeight * clientHeight) / scrollHeight));
  const travel = Math.max(0, railHeight - size);
  const ratio = Math.min(1, Math.max(0, scrollTop / range));
  return { visible: true, size, travel, position: travel * ratio, range };
}

/** Native scrolling drives each overlay, including touch momentum and keyboard scrolling. */
function attachScrollbar(port, isPage = false) {
  if (!port) return;
  const frame = isPage ? document.body : port.parentElement;
  if (!frame) return;

  const rail = document.createElement("div");
  rail.className = isPage ? "scroll-rail page-rail" : "scroll-rail";
  rail.setAttribute("aria-hidden", "true");
  const thumb = document.createElement("div");
  thumb.className = "scroll-thumb";
  rail.append(thumb);
  frame.append(rail);
  port.classList.add("has-scroll-rail");

  let scrollTimer = 0;
  let hoverTimer = 0;
  let frameId = 0;
  let scrolling = false;
  let hovering = false;
  let drag = null;
  let travel = 0;
  let range = 0;

  function syncVisibility() {
    const visible = !thumb.hidden && (scrolling || hovering || Boolean(drag));
    rail.classList.toggle("is-visible", visible);
    rail.classList.toggle("is-dragging", Boolean(drag));
  }

  function measure() {
    frameId = 0;
    const metrics = computeThumbMetrics(rail.clientHeight, port.clientHeight, port.scrollHeight, port.scrollTop);
    range = metrics.range;
    travel = metrics.travel;
    thumb.hidden = !metrics.visible;
    if (thumb.hidden) {
      scrolling = false;
      hovering = false;
      clearTimeout(scrollTimer);
      clearTimeout(hoverTimer);
      scrollTimer = 0;
      hoverTimer = 0;
      if (drag) {
        if (thumb.hasPointerCapture?.(drag.pointerId)) thumb.releasePointerCapture(drag.pointerId);
        drag = null;
      }
      syncVisibility();
      return;
    }
    thumb.style.height = metrics.size + "px";
    thumb.style.transform = `translateY(${metrics.position}px)`;
    syncVisibility();
  }

  function scheduleMeasure() {
    if (!frameId) frameId = requestAnimationFrame(measure);
  }

  function revealFromScroll() {
    scrolling = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      scrollTimer = 0;
      scrolling = false;
      syncVisibility();
    }, SCROLL_IDLE_MS);
    syncVisibility();
  }

  function setHovering(active) {
    if (active) {
      if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; }
      if (!hovering) {
        hovering = true;
        scheduleMeasure();
        syncVisibility();
      }
      return;
    }
    if (!hovering || hoverTimer) return;
    hoverTimer = setTimeout(() => {
      hoverTimer = 0;
      hovering = false;
      syncVisibility();
    }, HOVER_IDLE_MS);
  }

  function clearHoverImmediately() {
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; }
    if (hovering) {
      hovering = false;
      syncVisibility();
    }
  }

  function isPageBlocked() {
    return document.documentElement.classList.contains("age-pending") || Boolean(document.querySelector("dialog[open]"));
  }

  function onPointerMove(event) {
    if (event.pointerType !== "mouse") return;
    if (thumb.hidden || (isPage && isPageBlocked())) {
      clearHoverImmediately();
      return;
    }
    if (isPage) {
      const edge = document.documentElement.clientWidth || window.innerWidth;
      setHovering(event.clientX >= edge - EDGE_ZONE_PX && event.clientX <= edge + 2);
      return;
    }
    const rect = rail.getBoundingClientRect();
    const inEdge =
      rect.height > 0 &&
      event.clientX >= rect.right - EDGE_ZONE_PX &&
      event.clientX <= rect.right + 2 &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    setHovering(inEdge);
  }

  const scrollTarget = isPage ? window : port;
  scrollTarget.addEventListener("scroll", () => { scheduleMeasure(); revealFromScroll(); }, { passive: true });

  if (isPage) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", clearHoverImmediately);
    window.addEventListener("blur", clearHoverImmediately);
  } else {
    frame.addEventListener("pointermove", onPointerMove, { passive: true });
    frame.addEventListener("pointerleave", clearHoverImmediately);
  }

  // The thumb is beside its scrollport. Route wheel input over it to the same content.
  thumb.addEventListener("wheel", event => {
    if (event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    const units = [1, 16, port.clientHeight];
    port.scrollBy({ top: event.deltaY * units[event.deltaMode], behavior: "instant" });
  }, { passive: false });

  thumb.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    measure();
    if (!travel || !range) return;
    drag = { y: event.clientY, top: port.scrollTop, pointerId: event.pointerId };
    thumb.setPointerCapture(event.pointerId);
    syncVisibility();
  });
  thumb.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId || !travel) return;
    port.scrollTo({ top: drag.top + (event.clientY - drag.y) * range / travel, behavior: "instant" });
  });
  thumb.addEventListener("lostpointercapture", () => {
    drag = null;
    syncVisibility();
  });

  const sizeObserver = new ResizeObserver(scheduleMeasure);
  sizeObserver.observe(port);
  sizeObserver.observe(rail);
  if (isPage) {
    sizeObserver.observe(document.body);
    window.addEventListener("resize", scheduleMeasure, { passive: true });
  } else {
    // Cart contents and checkout steps can change without resizing their viewport.
    const contentObserver = new MutationObserver(scheduleMeasure);
    contentObserver.observe(port, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    port.addEventListener("load", scheduleMeasure, true);
  }
  measure();
}

export function initScrollbars() {
  attachScrollbar(document.scrollingElement, true);
  document.querySelectorAll("[data-scrollport]").forEach(port => attachScrollbar(port));
}
