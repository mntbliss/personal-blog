const panoramaRoot = document.querySelector('.project-panorama');
const panoramaViewport = panoramaRoot?.querySelector('.project-panorama-viewport');
const panoramaTrack = panoramaRoot?.querySelector('.project-panorama-track');
const projectCards = [...document.querySelectorAll('.masonry .card')];

if (panoramaRoot && panoramaViewport && panoramaTrack && projectCards.length) {
  const MAX_ROTATE_DEG = 36;
  const INERTIA_FRICTION = 0.0026;
  const FOCUS_EXTRA_WIDTH = 220;
  const LOOP_COPIES = 3;
  const SNAP_DURATION_MS = 780;
  const MIDDLE_COPY_INDEX = 1;

  const previews = [];
  let baseWidth = 160;
  let loopSegmentWidth = 0;
  let isNormalizingScroll = false;
  let widthsLocked = false;

  function refreshBaseWidth() {
    const sample = previews.find((preview) => !preview.element.classList.contains('is-hidden'))?.element;
    if (!sample) return;
    const previousWidth = sample.style.width;
    sample.style.width = '';
    baseWidth = parseFloat(getComputedStyle(sample).width) || 160;
    sample.style.width = previousWidth;
  }

  function clearPreviewWidths() {
    for (const preview of previews) {
      preview.focus = 0;
      preview.element.style.width = '';
      preview.element.classList.remove('is-focus');
    }
  }

  function collapseWidthsKeepingCenter() {
    const viewportBounds = panoramaViewport.getBoundingClientRect();
    const viewportCenterX = viewportBounds.left + viewportBounds.width / 2;

    let anchorPreview = null;
    let anchorCenterX = 0;
    let closestDistance = Infinity;

    for (const preview of previews) {
      if (preview.element.classList.contains('is-hidden')) continue;
      const bounds = preview.element.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const distance = Math.abs(centerX - viewportCenterX);
      if (distance < closestDistance) {
        closestDistance = distance;
        anchorPreview = preview;
        anchorCenterX = centerX;
      }
    }

    clearPreviewWidths();

    if (!anchorPreview) return;
    const bounds = anchorPreview.element.getBoundingClientRect();
    const newCenterX = bounds.left + bounds.width / 2;
    panoramaViewport.scrollLeft += newCenterX - anchorCenterX;
  }

  function createPreview(projectCard, projectIndex, copyIndex) {
    const sourceVideo = projectCard.querySelector('video');
    const title = projectCard.querySelector('h3')?.textContent?.trim() || `Project ${projectIndex + 1}`;
    const videoSrc = sourceVideo?.getAttribute('src');
    if (!videoSrc) return null;

    const isClone = copyIndex !== MIDDLE_COPY_INDEX;
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'project-panorama-item';
    element.dataset.category = projectCard.dataset.category || '';
    element.dataset.cardIndex = String(projectIndex);
    element.setAttribute('aria-label', `Jump to ${title}`);
    if (isClone) {
      element.setAttribute('aria-hidden', 'true');
      element.tabIndex = -1;
    }

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'none';
    video.src = videoSrc;
    video.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'project-panorama-label';
    label.textContent = title;

    element.append(video, label);
    panoramaTrack.appendChild(element);

    return {
      element,
      video,
      projectCard,
      focus: 0,
      projectIndex,
      copyIndex,
      isClone,
    };
  }

  for (let copyIndex = 0; copyIndex < LOOP_COPIES; copyIndex += 1) {
    projectCards.forEach((projectCard, projectIndex) => {
      const preview = createPreview(projectCard, projectIndex, copyIndex);
      if (preview) previews.push(preview);
    });
  }

  const projectsPerCopy = previews.length / LOOP_COPIES;

  function measureLoopSegmentWidth() {
    if (projectsPerCopy < 1) return 0;
    const firstPreview = previews[0]?.element;
    const nextCopyPreview = previews[projectsPerCopy]?.element;
    if (!firstPreview || !nextCopyPreview) return 0;

    const savedWidths = previews.map((preview) => preview.element.style.width);
    previews.forEach((preview) => {
      preview.element.style.width = '';
    });
    const segmentWidth = nextCopyPreview.offsetLeft - firstPreview.offsetLeft;
    previews.forEach((preview, index) => {
      preview.element.style.width = savedWidths[index];
    });
    return segmentWidth;
  }

  function refreshLoopMetrics() {
    refreshBaseWidth();
    loopSegmentWidth = measureLoopSegmentWidth();
  }

  function matchingPreviewOnCopy(preview, copyIndex = MIDDLE_COPY_INDEX) {
    return (
      previews.find(
        (candidate) =>
          candidate.copyIndex === copyIndex && candidate.projectIndex === preview.projectIndex
      ) || null
    );
  }

  function normalizeLoop() {
    const viewportBounds = panoramaViewport.getBoundingClientRect();
    const viewportCenterX = viewportBounds.left + viewportBounds.width / 2;

    let closestPreview = null;
    let closestDistance = Infinity;
    for (const preview of previews) {
      if (preview.element.classList.contains('is-hidden')) continue;
      const bounds = preview.element.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const distance = Math.abs(centerX - viewportCenterX);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestPreview = preview;
      }
    }

    if (!closestPreview || closestPreview.copyIndex === MIDDLE_COPY_INDEX) return 0;

    const middlePreview = matchingPreviewOnCopy(closestPreview, MIDDLE_COPY_INDEX);
    if (!middlePreview || middlePreview.element.classList.contains('is-hidden')) return 0;

    const fromBounds = closestPreview.element.getBoundingClientRect();
    const toBounds = middlePreview.element.getBoundingClientRect();
    const fromCenterX = fromBounds.left + fromBounds.width / 2;
    const toCenterX = toBounds.left + toBounds.width / 2;
    const scrollDelta = toCenterX - fromCenterX;
    if (Math.abs(scrollDelta) < 0.5) return 0;

    isNormalizingScroll = true;
    panoramaViewport.scrollLeft += scrollDelta;
    isNormalizingScroll = false;
    return scrollDelta;
  }

  let isDragging = false;
  let didDragMove = false;
  let dragStartX = 0;
  let dragStartScrollLeft = 0;
  let lastPointerX = 0;
  let lastPointerTime = 0;
  let scrollVelocity = 0;
  let transformFrameId = 0;
  let inertiaFrameId = 0;
  let inertiaLastTime = 0;
  let settleFrameId = 0;
  let snapFrameId = 0;
  let snapPreview = null;
  let snapStartedAt = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function easeOutQuint(progress) {
    return 1 - Math.pow(1 - progress, 5);
  }

  function stopInertia() {
    if (inertiaFrameId) {
      cancelAnimationFrame(inertiaFrameId);
      inertiaFrameId = 0;
    }
  }

  function stopSettle() {
    if (settleFrameId) {
      cancelAnimationFrame(settleFrameId);
      settleFrameId = 0;
    }
  }

  function stopSnap() {
    if (snapFrameId) {
      cancelAnimationFrame(snapFrameId);
      snapFrameId = 0;
    }
    snapPreview = null;
  }

  function distanceFromViewportCenter(element) {
    const viewportBounds = panoramaViewport.getBoundingClientRect();
    const viewportCenterX = viewportBounds.left + viewportBounds.width / 2;
    const bounds = element.getBoundingClientRect();
    return bounds.left + bounds.width / 2 - viewportCenterX;
  }

  function pickSnapPreview() {
    const viewportBounds = panoramaViewport.getBoundingClientRect();
    const viewportCenterX = viewportBounds.left + viewportBounds.width / 2;
    const flickDirection = Math.abs(scrollVelocity) > 0.12 ? Math.sign(scrollVelocity) : 0;
    let bestPreview = null;
    let bestScore = Infinity;

    for (const preview of previews) {
      if (preview.element.classList.contains('is-hidden')) continue;
      const bounds = preview.element.getBoundingClientRect();
      if (bounds.right < viewportBounds.left - 120 || bounds.left > viewportBounds.right + 120) continue;

      const offsetFromCenter = bounds.left + bounds.width / 2 - viewportCenterX;
      let score = Math.abs(offsetFromCenter);
      if (flickDirection !== 0) {
        if (flickDirection > 0 && offsetFromCenter < -14) score += 600;
        if (flickDirection < 0 && offsetFromCenter > 14) score += 600;
        if (Math.sign(offsetFromCenter) === flickDirection) score -= 40;
      }
      if (score < bestScore) {
        bestScore = score;
        bestPreview = preview;
      }
    }
    return bestPreview;
  }

  function updateTransforms({ syncVideos = true } = {}) {
    if (!isNormalizingScroll) {
      const scrollShift = normalizeLoop();
      if (scrollShift && isDragging) dragStartScrollLeft += scrollShift;
    }

    const viewportBounds = panoramaViewport.getBoundingClientRect();
    const viewportCenterX = viewportBounds.left + viewportBounds.width / 2;
    const distanceSpread = Math.max(viewportBounds.width * 0.32, 1);
    let needsSettle = false;

    let closestPreview = null;
    let closestDistance = Infinity;
    const visiblePreviews = [];

    for (const preview of previews) {
      const { element, video } = preview;
      if (element.classList.contains('is-hidden')) {
        if (syncVideos) video.pause();
        preview.focus = 0;
        element.style.width = '';
        element.style.transform = '';
        element.classList.remove('is-focus');
        continue;
      }

      const bounds = element.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const normalizedDistance = (centerX - viewportCenterX) / distanceSpread;
      const absoluteDistance = Math.abs(normalizedDistance);
      visiblePreviews.push({ preview, normalizedDistance, absoluteDistance, bounds });
      if (absoluteDistance < closestDistance) {
        closestDistance = absoluteDistance;
        closestPreview = preview;
      }
    }

    for (const { preview, normalizedDistance, absoluteDistance, bounds } of visiblePreviews) {
      const { element, video } = preview;
      const rawFocus = preview === closestPreview ? clamp(1 - absoluteDistance * 1.65, 0, 1) : 0;
      const targetFocus = widthsLocked ? preview.focus : rawFocus * rawFocus;
      const focusSpeed = snapFrameId ? 0.1 : 0.18;

      if (!widthsLocked) {
        preview.focus += (targetFocus - preview.focus) * focusSpeed;
        if (Math.abs(targetFocus - preview.focus) > 0.004) needsSettle = true;
      }

      const focus = preview.focus;
      const rotateY = clamp(-normalizedDistance * MAX_ROTATE_DEG, -MAX_ROTATE_DEG, MAX_ROTATE_DEG);
      const translateZ = focus * 28;

      if (!widthsLocked) {
        element.style.width = focus > 0.01 ? `${baseWidth + focus * FOCUS_EXTRA_WIDTH}px` : '';
        element.classList.toggle('is-focus', focus > 0.55);
      }
      element.style.transform = `translateZ(${translateZ}px) rotateY(${rotateY}deg)`;

      if (syncVideos) {
        const isVisible =
          bounds.right > viewportBounds.left - 40 && bounds.left < viewportBounds.right + 40;
        if (isVisible) {
          if (video.paused) video.play().catch(() => {});
        } else if (!video.paused) {
          video.pause();
        }
      }
    }

    return needsSettle;
  }

  function startSnap() {
    stopInertia();
    stopSettle();
    stopSnap();

    widthsLocked = false;
    collapseWidthsKeepingCenter();
    refreshLoopMetrics();
    normalizeLoop();

    snapPreview = pickSnapPreview();
    scrollVelocity = 0;
    if (!snapPreview) {
      startSettle();
      return;
    }

    snapStartedAt = performance.now();

    const tick = (now) => {
      snapFrameId = 0;
      if (!snapPreview || snapPreview.element.classList.contains('is-hidden')) {
        snapPreview = null;
        startSettle();
        return;
      }

      const progress = Math.min(1, (now - snapStartedAt) / SNAP_DURATION_MS);
      const eased = easeOutQuint(progress);
      const offsetFromCenter = distanceFromViewportCenter(snapPreview.element);
      const chaseStrength = 0.045 + (1 - eased) * 0.1;
      panoramaViewport.scrollLeft += offsetFromCenter * chaseStrength;
      normalizeLoop();
      updateTransforms({ syncVideos: progress > 0.35 });

      if (snapPreview.copyIndex !== MIDDLE_COPY_INDEX) {
        const middlePreview = matchingPreviewOnCopy(snapPreview, MIDDLE_COPY_INDEX);
        if (middlePreview) snapPreview = middlePreview;
      }

      const isFinished =
        progress >= 1 && Math.abs(distanceFromViewportCenter(snapPreview.element)) < 1.2;
      if (isFinished) {
        panoramaViewport.scrollLeft += distanceFromViewportCenter(snapPreview.element);
        normalizeLoop();
        updateTransforms();
        snapPreview = null;
        startSettle();
        return;
      }

      snapFrameId = requestAnimationFrame(tick);
    };

    snapFrameId = requestAnimationFrame(tick);
  }

  function scheduleUpdate() {
    if (transformFrameId || inertiaFrameId || snapFrameId) return;
    transformFrameId = requestAnimationFrame(() => {
      transformFrameId = 0;
      const needsSettle = updateTransforms({ syncVideos: !isDragging && !widthsLocked });
      if (needsSettle && !isDragging && !snapFrameId) startSettle();
    });
  }

  function startSettle() {
    if (settleFrameId || inertiaFrameId || snapFrameId || isDragging) return;
    const tick = () => {
      settleFrameId = 0;
      const needsSettle = updateTransforms();
      if (needsSettle && !isDragging && !inertiaFrameId && !snapFrameId) {
        settleFrameId = requestAnimationFrame(tick);
      }
    };
    settleFrameId = requestAnimationFrame(tick);
  }

  function runInertia(now) {
    inertiaFrameId = 0;
    if (!inertiaLastTime) inertiaLastTime = now;
    const deltaMs = Math.min(now - inertiaLastTime, 32);
    inertiaLastTime = now;

    const decay = Math.exp(-INERTIA_FRICTION * deltaMs);
    scrollVelocity *= decay;
    panoramaViewport.scrollLeft += scrollVelocity * deltaMs;
    updateTransforms({ syncVideos: false });

    if (Math.abs(scrollVelocity) > 0.1) {
      inertiaFrameId = requestAnimationFrame(runInertia);
    } else {
      startSnap();
    }
  }

  function startInertia() {
    stopInertia();
    if (Math.abs(scrollVelocity) < 0.08) {
      startSnap();
      return;
    }
    scrollVelocity = clamp(scrollVelocity, -2.2, 2.2);
    inertiaLastTime = 0;
    inertiaFrameId = requestAnimationFrame(runInertia);
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopInertia();
    stopSettle();
    stopSnap();
    scrollVelocity = 0;
    isDragging = true;
    didDragMove = false;
    widthsLocked = true;
    dragStartX = event.clientX;
    dragStartScrollLeft = panoramaViewport.scrollLeft;
    lastPointerX = event.clientX;
    lastPointerTime = performance.now();
    panoramaViewport.classList.add('is-dragging');
    panoramaViewport.setPointerCapture(event.pointerId);
    updateTransforms({ syncVideos: false });
  }

  function onPointerMove(event) {
    if (!isDragging) return;
    const now = performance.now();
    const dragDistance = event.clientX - dragStartX;
    if (Math.abs(dragDistance) > 4) didDragMove = true;

    const frameDistance = event.clientX - lastPointerX;
    const frameDuration = now - lastPointerTime;
    if (frameDuration > 0 && frameDuration < 64) {
      const instantVelocity = -frameDistance / frameDuration;
      scrollVelocity = scrollVelocity * 0.7 + instantVelocity * 0.3;
    }
    lastPointerX = event.clientX;
    lastPointerTime = now;

    panoramaViewport.scrollLeft = dragStartScrollLeft - dragDistance;
    scheduleUpdate();
  }

  function onPointerUp(event) {
    if (!isDragging) return;
    isDragging = false;
    panoramaViewport.classList.remove('is-dragging');
    try {
      panoramaViewport.releasePointerCapture(event.pointerId);
    } catch {}

    if (performance.now() - lastPointerTime > 90) scrollVelocity = 0;
    startInertia();
  }

  panoramaViewport.addEventListener('pointerdown', onPointerDown);
  panoramaViewport.addEventListener('pointermove', onPointerMove);
  panoramaViewport.addEventListener('pointerup', onPointerUp);
  panoramaViewport.addEventListener('pointercancel', onPointerUp);
  panoramaViewport.addEventListener(
    'scroll',
    () => {
      if (isNormalizingScroll || snapFrameId || inertiaFrameId) return;
      scheduleUpdate();
    },
    { passive: true }
  );

  panoramaTrack.addEventListener('click', (event) => {
    if (didDragMove) {
      event.preventDefault();
      return;
    }
    const previewElement = event.target.closest('.project-panorama-item');
    if (!previewElement) return;
    const preview = previews.find((candidate) => candidate.element === previewElement);
    preview?.projectCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  function jumpToMiddleCopy() {
    clearPreviewWidths();
    widthsLocked = false;
    refreshLoopMetrics();
    if (loopSegmentWidth <= 0) return;
    isNormalizingScroll = true;
    panoramaViewport.scrollLeft = loopSegmentWidth;
    isNormalizingScroll = false;
  }

  window.addEventListener('resize', () => {
    const scrollRatio =
      loopSegmentWidth > 0 ? (panoramaViewport.scrollLeft % loopSegmentWidth) / loopSegmentWidth : 0;
    clearPreviewWidths();
    refreshLoopMetrics();
    if (loopSegmentWidth > 0) {
      isNormalizingScroll = true;
      panoramaViewport.scrollLeft = loopSegmentWidth + scrollRatio * loopSegmentWidth;
      isNormalizingScroll = false;
    }
    scheduleUpdate();
  });

  requestAnimationFrame(() => {
    jumpToMiddleCopy();
    updateTransforms();
    startSnap();
  });

  const projectFilters = document.querySelector('.project-filters');
  projectFilters?.addEventListener('click', (event) => {
    if (!event.target.closest('.filter-btn')) return;
    stopInertia();
    stopSettle();
    stopSnap();
    scrollVelocity = 0;
    requestAnimationFrame(() => {
      previews.forEach((preview) => {
        preview.element.classList.toggle(
          'is-hidden',
          preview.projectCard.classList.contains('is-hidden')
        );
      });
      jumpToMiddleCopy();
      startSnap();
    });
  });
}
