(() => {
	const image = document.querySelector('.links > a[href="demo/"] > img');
	const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
	if (!image || motionPreference.matches) return;

	const canvas = document.createElement('canvas');
	const ink = canvas.getContext('2d');
	if (!ink) return;

	// Draw in the coordinate system of demo.svg, with room for the key and the leap.
	const left = 12;
	const above = 68;
	const width = 66;
	const height = above + 30;
	const wrapper = document.createElement('span');
	wrapper.style.cssText = 'display:inline-grid;flex:none;position:relative';
	canvas.style.cssText = `position:absolute;left:-${left}px;top:-${above}px;`
		+ `width:${width}px;height:${height}px;pointer-events:none`;
	canvas.setAttribute('aria-hidden', 'true');
	image.before(wrapper);
	wrapper.append(image, canvas);

	const outline = '#191919';
	const charcoal = '#1c1c1f';
	const blue = '#0087f5';
	const hinge = [[17.5, 2.7], [30.5, 9.2]];
	const cavity = new Path2D('M4.5 9.2 17.5 2.7 30.5 9.2 17.5 15.7Z');
	const aboveBox = new Path2D('M-12 -68H54V9.2H30.5L17.5 15.7 4.5 9.2H-12Z');
	const boxFront = new Path2D(
		'M3.35 9.2 17.5 16.275 31.65 9.2V21.8Q31.65 22.5 31.0143 22.8286'
		+ 'L18.0143 29.3286Q17.5 29.59 16.9857 29.3286L3.9857 22.8286'
		+ 'Q3.35 22.5 3.35 21.8Z'
	);
	const boxFaces = new Path2D(
		'M5.65 11.0607 16.35 16.4107V26.4393L5.65 21.0893Z'
		+ 'M18.65 16.4107 29.35 11.0607V21.0893L18.65 26.4393Z'
	);
	const boxMark = new Path2D('M21.6 17.5 27.3 16.8 21.6 22.7Z');
	const keyBow = new Path2D('M0 0C-7 -1 -6 -6 -3 -6C0 -6 1 -3 0 0C7 1 6 6 3 6C0 6 -1 3 0 0Z');
	const keyStem = new Path2D('M0 17.4 6.6 16.3');
	// Trace the head in the coordinate system of the reference drawing.
	const head = new Path2D(
		'M395 453 650 216 722 150 Q726 146 726 153 L747 256 779 406 823 631'
		+ 'Q824 660 785 656 C659 638 539 591 447 539Z'
	);
	const mouseSilhouette = new Path2D(head);
	for (const [x, y, radius] of [
		[406, 448, 104], [723, 165, 89], [731, 480, 92], [827, 645, 41]
	]) {
		mouseSilhouette.moveTo(x + radius, y);
		mouseSilhouette.arc(x, y, radius, 0, 2 * Math.PI);
		mouseSilhouette.closePath();
	}
	const sparkRays = [[851, 374, 882, 316], [893, 421, 955, 383], [900, 483, 968, 487]];
	const eyes = [
		{x: 584.5, y: 505, radius: 58.5, pupilRadius: 23.5, restX: 25, restY: 6.5},
		{x: 730.5, y: 480, radius: 82.5, pupilRadius: 31, restX: -9.5, restY: 16}
	];
	const pupils = eyes.map(({restX, restY}) => ({x: restX, y: restY}));
	// Pointer speed thresholds in CSS pixels per second.
	const trackingSpeed = 500;
	const annoyedSpeed = 2000;
	const angrySpeed = 8000;
	const motionHold = .28;
	const launchDelay = .055;
	const settleTime = 3.2;
	const frownHold = 2.5;
	const frownReturn = .42;
	const frownStare = 2;
	const readLines = 5;
	const idleActions = [
		{type: 'read', delay: 2.4, duration: readLines * 1.04},
		{type: 'wink', delay: 2.8, duration: .46},
		{type: 'down', delay: 3.4, duration: 1.2},
		{type: 'right', delay: 3.6, duration: 2.2},
		{type: 'follow', delay: 3, duration: 3.2}
	];
	const remainingIdleActions = [];
	let pointer;
	let pointerInWindow = false;
	let lastMotion = -Infinity;
	let lastAnnoyedMotion = -Infinity;
	let lastAngryMotion = -Infinity;
	let lastGazeUpdate = 0;
	let idleAction;
	let idleStartsAt;
	let lastIdleAction;
	let nextBlink = settleTime + 1.35;
	let furrow = 0;
	let angerSparksAt = -Infinity;
	let angerSparkBursts = 0;
	let angerSparksReady = true;
	let headTransform;

	function dot(x, y, radius, color) {
		ink.beginPath();
		ink.arc(x, y, radius, 0, 2 * Math.PI);
		ink.fillStyle = color;
		ink.fill();
	}

	function drawKey(angle) {
		ink.strokeStyle = '#65727c';
		ink.lineWidth = 1.1;
		ink.stroke(keyStem);
		dot(6.6, 16.3, 1, '#65727c');
		ink.save();
		ink.translate(0, 17.4);
		ink.scale(.66, 1);
		ink.rotate(angle);
		ink.stroke(keyBow);
		ink.restore();
	}

	function drawFallingKey(angle, time) {
		if (time >= .4) return;
		ink.save();
		ink.translate(1 - 11 * time, 17.4 + 4 * time + 145 * time ** 2);
		ink.rotate(-7 * time);
		ink.translate(-1, -17.4);
		drawKey(angle);
		ink.restore();
	}

	function canvasPoint(clientX, clientY) {
		const rect = canvas.getBoundingClientRect();
		return {
			x: (clientX - rect.left) * canvas.width / rect.width,
			y: (clientY - rect.top) * canvas.height / rect.height
		};
	}

	function drawLid(angle) {
		const offsetX = -13 * Math.cos(angle);
		const offsetY = 6.5 * Math.cos(angle) - 14.5 * Math.sin(angle);
		const [[backX, backY], [rightX, rightY]] = hinge;
		ink.beginPath();
		ink.moveTo(backX, backY);
		ink.lineTo(rightX, rightY);
		ink.lineTo(rightX + offsetX, rightY + offsetY);
		ink.lineTo(backX + offsetX, backY + offsetY);
		ink.closePath();
		ink.fillStyle = '#e2e8ef';
		ink.fill();
		ink.strokeStyle = outline;
		ink.lineWidth = 2;
		ink.stroke();
	}

	function drawSpring(rootX, rootY, sway, extension) {
		// Paint the far side of the helix first so the bright turns cross in front of it.
		const turns = 3;
		const segments = turns * 24;
		const phaseStep = turns * 2 * Math.PI / segments;
		const depth = Math.min(2.1, extension / 11);
		const rear = new Path2D();
		const front = new Path2D();
		rear.moveTo(rootX, rootY);
		front.moveTo(rootX, rootY);
		for (let segment = 1; segment <= segments; segment++) {
			const fraction = segment / segments;
			const phase = segment * phaseStep;
			const taper = Math.min(1, fraction * 9, (1 - fraction) * 9);
			const x = rootX + sway * fraction ** 1.6 + 4.8 * taper * Math.sin(phase);
			const y = rootY - extension * fraction + depth * taper * Math.cos(phase);
			if (Math.cos(phase - phaseStep / 2) < -.5) {
				rear.lineTo(x, y);
				front.moveTo(x, y);
			}
			else {
				front.lineTo(x, y);
				rear.moveTo(x, y);
			}
		}
		ink.lineWidth = Math.min(3.4, Math.max(2.2, extension * .21));
		ink.strokeStyle = '#0759a7';
		ink.stroke(rear);
		ink.strokeStyle = blue;
		ink.stroke(front);
	}

	function drawSparks(age, bursts) {
		const burstInterval = .53;
		if (age < 0 || age >= bursts * burstInterval) return;
		const strength = age < burstInterval ? 1 : .72;
		const elapsed = age % burstInterval;
		ink.save();
		ink.strokeStyle = blue;
		ink.lineWidth = 29;
		for (const [index, [x, y, endX, endY]] of sparkRays.entries()) {
			const progress = (elapsed - index * .045) / .32;
			if (progress < 0 || progress >= 1) continue;
			const driftX = (endX - x) * progress * .45;
			const driftY = (endY - y) * progress * .45;
			ink.globalAlpha = strength * Math.min(1, progress * 8) * (1 - progress) ** .65;
			ink.beginPath();
			ink.moveTo(x + driftX, y + driftY);
			ink.lineTo(endX + driftX, endY + driftY);
			ink.stroke();
		}
		ink.restore();
	}

	function idleExpression(flight, interrupted) {
		if (interrupted) {
			if (idleStartsAt !== undefined && flight >= idleStartsAt) idleAction = undefined;
			idleStartsAt = undefined;
			return;
		}
		if (idleStartsAt !== undefined && flight >= idleStartsAt + idleAction.duration) {
			idleAction = undefined;
			idleStartsAt = undefined;
		}
		if (!idleAction) {
			if (!remainingIdleActions.length) remainingIdleActions.push(...idleActions);
			const choices = remainingIdleActions.filter(action => action !== lastIdleAction);
			idleAction = choices[Math.floor(Math.random() * choices.length)];
			remainingIdleActions.splice(remainingIdleActions.indexOf(idleAction), 1);
			lastIdleAction = idleAction;
		}
		const {type, delay, duration} = idleAction;
		idleStartsAt ??= flight + delay * (1 + 2 * Math.random());
		const elapsed = flight - idleStartsAt;
		if (elapsed < 0) return;
		const progress = elapsed / duration;
		switch (type) {
			case 'read': {
				const lines = progress * readLines;
				return {aim: [-.72 + 1.44 * (lines % 1), -.72 + .065 * Math.floor(lines)]};
			}
			case 'wink': return {wink: Math.min(1, elapsed / .11, (duration - elapsed) / .16)};
			case 'down': return {aim: [-.63 + 1.26 * progress, .72]};
			case 'right': return {aim: [.94, -.05]};
			case 'follow': return {follow: true};
		}
	}

	function clipUpperLid(x, y, radius, side, amount, closure) {
		const outerX = x + side * (radius + 1);
		const innerX = x - side * (radius + 1);
		const bottom = y + radius + 1;
		const outerBrow = y - radius * (1 - .22 * amount);
		const innerBrow = y - radius * (1 - .78 * amount);
		const outerY = outerBrow + (bottom - outerBrow) * closure;
		const innerY = innerBrow + (bottom - innerBrow) * closure;
		ink.beginPath();
		ink.moveTo(outerX, outerY);
		ink.lineTo(innerX, innerY);
		ink.lineTo(innerX, bottom);
		ink.lineTo(outerX, bottom);
		ink.closePath();
		ink.clip();
	}

	function drawEyes(flight) {
		const elapsed = Math.min(.06, flight - lastGazeUpdate);
		const blend = 1 - Math.exp(-14 * elapsed);
		lastGazeUpdate = flight;
		const settled = flight >= settleTime;
		const now = performance.now() / 1000;
		const sinceAngryMotion = now - lastAngryMotion;
		const angry = settled && sinceAngryMotion < frownHold + frownReturn + frownStare;
		const annoyed = settled && now - lastAnnoyedMotion < motionHold;
		const watching = angry && sinceAngryMotion < frownHold;
		const facingReader = angry && !watching;
		const returning = facingReader && sinceAngryMotion < frownHold + frownReturn;
		const staring = facingReader && !returning;
		const followingMovement = pointerInWindow && !facingReader && now - lastMotion < motionHold;
		const tracking = settled && pointer && (watching || followingMovement);
		const expression = settled ? idleExpression(flight, tracking || facingReader) : undefined;
		let target;
		if (pointer && (tracking || (pointerInWindow && expression?.follow))) {
			// Use the head's drawing coordinates so the gaze stays aligned while it sways.
			target = ink.getTransform().inverse().transformPoint(canvasPoint(pointer.x, pointer.y));
		}
		const frownAmount = angry ? 1.12 : annoyed ? .55 : 0;
		furrow += (frownAmount - furrow) * blend;
		if (staring || (!angry && furrow <= .02)) angerSparksReady = true;
		const eyeBlend = returning ? 1 - Math.exp(-8 * elapsed) : blend;
		const blinkDuration = .17;
		const blinkSpeed = 1.5;
		if (flight >= nextBlink + blinkDuration / blinkSpeed) nextBlink = flight + 3.1 + Math.random() * 3.4;
		const blinkAge = (flight - nextBlink) * blinkSpeed;
		const blink = expression?.wink ? 0 : Math.max(0, Math.min(1, blinkAge / .06, (blinkDuration - blinkAge) / .09));
		for (const [index, {x, y, radius, pupilRadius, restX, restY}] of eyes.entries()) {
			const range = radius - pupilRadius - 5;
			let aimX = facingReader ? 0 : restX;
			let aimY = facingReader ? 0 : restY;
			if (target) {
				const dx = target.x - x;
				const dy = target.y - y;
				const reach = range / Math.hypot(dx, dy, 200);
				aimX = dx * reach;
				aimY = dy * reach;
			}
			else if (expression?.aim) {
				aimX = expression.aim[0] * range;
				aimY = expression.aim[1] * range;
			}
			const pupil = pupils[index];
			pupil.x += (aimX - pupil.x) * eyeBlend;
			pupil.y += (aimY - pupil.y) * eyeBlend;
			const closure = index === 1 && expression?.wink ? expression.wink : blink;
			ink.save();
			if (furrow > .02 || closure > 0) clipUpperLid(x, y, radius, index === 0 ? -1 : 1, furrow, closure);
			dot(x, y, radius, '#fff');
			dot(x + pupil.x, y + pupil.y, pupilRadius, '#141416');
			ink.restore();
		}
	}

	function drawMouse(x, y, tilt, flight, closing) {
		ink.save();
		ink.translate(x, y);
		ink.rotate(tilt);
		// Align the underside of the head with the free end of the spring.
		ink.scale(.055, .055);
		ink.translate(-650, -623);
		if (!closing) headTransform = ink.getTransform();
		// Fade the outer edge of the white line, then cover the part inside the silhouette.
		ink.strokeStyle = 'rgba(255, 255, 255, .26)';
		ink.lineWidth = 36;
		ink.stroke(mouseSilhouette);
		ink.strokeStyle = 'rgba(255, 255, 255, .82)';
		ink.lineWidth = 18;
		ink.stroke(mouseSilhouette);
		ink.fillStyle = charcoal;
		ink.fill(mouseSilhouette);
		dot(393, 442, 67, blue);
		dot(730, 149, 56, blue);
		ink.fillStyle = charcoal;
		ink.fill(head);
		drawEyes(flight);
		dot(822, 632, 12, '#fff');
		if (!closing) {
			drawSparks(flight - 1.05, 2);
			drawSparks(performance.now() / 1000 - angerSparksAt, angerSparkBursts);
		}
		ink.restore();
	}

	// Analytic damped oscillator, with time in seconds and frequency in radians per second.
	function recoil(time, displacement, velocity, damping, frequency) {
		const phase = frequency * time;
		return Math.exp(-damping * time) * (displacement * Math.cos(phase)
			+ (velocity + damping * displacement) / frequency * Math.sin(phase));
	}

	function lidAngleAt(time) {
		return 1.99 - recoil(time, 1.99, 0, 15, 23);
	}

	function springPose(time) {
		const flight = Math.max(0, time - launchDelay);
		const idle = 1 - Math.exp(-flight);
		const sway = recoil(flight, -1.2, 70, 1.65, 8.7) + idle * .75 * Math.sin(flight * 2);
		const extension = 26 + recoil(flight, -45, 190, 2.2, 13) + idle * .3 * Math.sin(flight * 3);
		const tilt = recoil(flight, -.10, 2.5, 1.9, 10.1) + sway * .024 + idle * .022 * Math.sin(flight * 2.4);
		return {flight, sway, extension, tilt};
	}

	function drawOpenBox(angle, {flight, sway, extension, tilt}, closing = false) {
		ink.fillStyle = '#303d49';
		ink.fill(cavity);
		ink.strokeStyle = outline;
		ink.lineWidth = 2;
		ink.stroke(cavity);
		drawLid(angle);

		const rootX = 17.5;
		const rootY = 19.5;
		ink.save();
		ink.clip(aboveBox);
		if (extension > 0) drawSpring(rootX, rootY, sway, extension);
		if (flight > 0 && extension > -30) drawMouse(rootX + sway, rootY - extension, tilt, flight, closing);
		ink.restore();
		ink.fillStyle = outline;
		ink.fill(boxFront);
		ink.fillStyle = '#fff';
		ink.fill(boxFaces);
		ink.fillStyle = blue;
		ink.fill(boxMark);
	}

	const windDuration = 20;
	const normalSpeed = 4;
	const totalTicks = windDuration * normalSpeed;
	const cueTicks = 3 * normalSpeed;
	const hoverDuration = 3;
	const speedRamp = .65;
	const turnPerTick = Math.PI / 16;
	const keyStart = -Math.PI / 7;
	const unwindAngle = turnPerTick * totalTicks;
	const quietPeriod = 5 * 60_000;
	const retreatDuration = .58;
	const closingDuration = .24;
	const keyInsertDuration = .32;
	const rewindDuration = 2.5;
	const closedAt = retreatDuration + closingDuration;
	const rewindAt = closedAt + keyInsertDuration;
	const start = performance.now();
	let winding = {start, ticks: 0, speed: normalSpeed, target: normalSpeed, ramp: speedRamp};
	let popAt = start + windDuration * 1000;
	let frame;
	let timer;
	let quietTimer;
	let quietUntil;
	let reset;
	let opened = false;
	let inView = true;

	function scheduleFrame() {
		if (frame === undefined) frame = requestAnimationFrame(animate);
	}

	function beginReset(now) {
		if (!opened || reset) return;
		clearTimeout(quietTimer);
		const openTime = (now - popAt) / 1000;
		reset = {start: now, openTime, pose: springPose(openTime), lid: lidAngleAt(openTime)};
		headTransform = undefined;
		scheduleFrame();
	}

	function waitForQuietPeriod() {
		const now = performance.now();
		const remaining = quietUntil - now;
		if (remaining > 0) quietTimer = setTimeout(waitForQuietPeriod, remaining);
		else beginReset(now);
	}

	function smoothStep(value) {
		const fraction = Math.max(0, Math.min(1, value));
		return fraction ** 2 * (3 - 2 * fraction);
	}

	function drawReset(time) {
		if (time < closedAt) {
			const retreat = smoothStep(time / retreatDuration);
			const closing = smoothStep((time - retreatDuration) / closingDuration);
			const {flight, sway, extension, tilt} = reset.pose;
			drawOpenBox(reset.lid * (1 - closing), {
				flight,
				sway: sway * (1 - retreat),
				extension: extension * (1 - retreat) - 31 * retreat,
				tilt: tilt * (1 - retreat) - .16 * Math.sin(Math.PI * retreat)
			}, true);
			drawFallingKey(keyStart + unwindAngle, reset.openTime + time);
			return;
		}
		if (image.style.visibility === 'hidden') image.style.removeProperty('visibility');
		const slide = smoothStep((time - closedAt) / keyInsertDuration);
		const rewind = Math.max(0, (time - rewindAt) / rewindDuration);
		ink.save();
		ink.translate(-20 * (1 - slide), 0);
		// Rewind exactly as far as the full tic-tac advanced the key.
		drawKey(keyStart + unwindAngle * (1 - rewind));
		ink.restore();
	}

	function startNextWinding(now) {
		reset = undefined;
		opened = false;
		image.style.removeProperty('visibility');
		winding = {start: now, ticks: 0, speed: normalSpeed, target: normalSpeed, ramp: speedRamp};
		popAt = now + windDuration * 1000;
		lastMotion = lastAnnoyedMotion = lastAngryMotion = -Infinity;
		lastGazeUpdate = 0;
		idleAction = idleStartsAt = lastIdleAction = undefined;
		remainingIdleActions.length = 0;
		nextBlink = settleTime + 1.35;
		for (const [index, {restX, restY}] of eyes.entries()) {
			pupils[index].x = restX;
			pupils[index].y = restY;
		}
		furrow = 0;
		angerSparksAt = -Infinity;
		angerSparkBursts = 0;
		angerSparksReady = true;
		if (pointerInWindow && image.matches(':hover')) setHover(true);
	}

	function windingAt(now) {
		const time = Math.max(0, (now - winding.start) / 1000);
		const rampProgress = Math.min(1, time / winding.ramp);
		const speedChange = winding.target - winding.speed;
		// Integrate the smooth change in speed so partial ticks survive a hover transition.
		const acceleration = rampProgress ** 2 * (3 - 2 * rampProgress);
		const distance = winding.ramp * rampProgress ** 3 * (1 - rampProgress / 2);
		return {
			ticks: winding.ticks + winding.speed * time
				+ speedChange * (distance + Math.max(0, time - winding.ramp)),
			speed: winding.speed + speedChange * acceleration
		};
	}

	function setHover(hovered) {
		const now = performance.now();
		if (reset || now >= popAt) return;
		const {ticks, speed} = windingAt(now);
		const remaining = totalTicks - ticks;
		// Leave enough travel to reach normal speed before the latch releases.
		const ramp = Math.min(speedRamp, remaining / (speed + normalSpeed));
		const target = hovered
			? Math.max(speed, (remaining - speed * ramp / 2) / (hoverDuration - ramp / 2))
			: normalSpeed;
		winding = {start: now, ticks, speed, target, ramp};
		const rampTicks = (speed + target) * ramp / 2;
		popAt = now + (ramp + (remaining - rampTicks) / target) * 1000;
		clearTimeout(timer);
		scheduleFrame();
	}

	function animate(now) {
		frame = undefined;
		// Render above display resolution so the fine outline stays smooth as it tilts.
		const pixelRatio = 2 * devicePixelRatio;
		const pixelWidth = Math.round(width * pixelRatio);
		const pixelHeight = Math.round(height * pixelRatio);
		if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
			canvas.width = pixelWidth;
			canvas.height = pixelHeight;
		}
		ink.setTransform(pixelRatio, 0, 0, pixelRatio, left * pixelRatio, above * pixelRatio);
		ink.clearRect(-left, -above, width, height);
		ink.lineJoin = 'round';
		ink.lineCap = 'round';

		if (reset) {
			const time = (now - reset.start) / 1000;
			if (time < rewindAt + rewindDuration) {
				drawReset(time);
				scheduleFrame();
				return;
			}
			startNextWinding(now);
		}

		if (now < popAt) {
			const {ticks} = windingAt(now);
			const tick = Math.floor(ticks);
			drawKey(keyStart + turnPerTick * tick);
			const cue = (tick - (totalTicks - cueTicks) + 1) / cueTicks;
			if (cue > 0) {
				ink.save();
				ink.globalAlpha = cue;
				ink.fillStyle = blue;
				ink.fill(boxMark);
				ink.restore();
			}
			const changingSpeed = now < winding.start + winding.ramp * 1000;
			if (winding.target > normalSpeed || changingSpeed) {
				scheduleFrame();
			}
			else {
				const untilTick = (tick + 1 - ticks) * 1000 / normalSpeed;
				timer = setTimeout(scheduleFrame, untilTick);
			}
			return;
		}

		if (!opened) {
			opened = true;
			image.style.visibility = 'hidden';
			quietUntil = popAt + quietPeriod;
			quietTimer = setTimeout(waitForQuietPeriod, Math.max(0, quietUntil - now));
		}
		const time = (now - popAt) / 1000;
		drawOpenBox(lidAngleAt(time), springPose(time));
		drawFallingKey(keyStart + unwindAngle, time);
		if (time < settleTime || inView) scheduleFrame();
	}

	const observer = new IntersectionObserver(([entry]) => {
		inView = entry.isIntersecting;
		if (inView && opened) scheduleFrame();
	});
	observer.observe(wrapper);
	const interaction = new AbortController();
	const {signal} = interaction;
	document.addEventListener('click', event => {
		if (!headTransform || event.detail === 0) return;
		const {x, y} = canvasPoint(event.clientX, event.clientY);
		if (!ink.isPointInPath(aboveBox, x, y)) return;
		ink.save();
		ink.setTransform(headTransform);
		const hitsHead = ink.isPointInPath(mouseSilhouette, x, y);
		ink.restore();
		if (!hitsHead) return;
		event.preventDefault();
		event.stopPropagation();
		beginReset(performance.now());
	}, {signal, capture: true});
	image.addEventListener('pointerenter', event => {
		if (event.pointerType !== 'touch') setHover(true);
	}, {signal});
	image.addEventListener('pointerleave', event => {
		if (event.pointerType !== 'touch') setHover(false);
	}, {signal});
	document.addEventListener('pointermove', event => {
		if (event.pointerType !== 'mouse') return;
		const now = performance.now() / 1000;
		const {clientX: x, clientY: y} = event;
		if (pointerInWindow) {
			const distance = Math.hypot(x - pointer.x, y - pointer.y);
			const elapsed = Math.max(.008, Math.min(.2, now - pointer.at));
			const speed = distance / elapsed;
			if (speed >= trackingSpeed) lastMotion = now;
			if (speed >= annoyedSpeed) {
				lastAnnoyedMotion = now;
				if (opened && !reset) quietUntil = now * 1000 + quietPeriod;
			}
			if (speed >= angrySpeed) {
				if (angerSparksReady && opened && !reset && now >= popAt / 1000 + launchDelay + settleTime) {
					angerSparksAt = now;
					angerSparkBursts = 1 + Math.floor(2 * Math.random());
					angerSparksReady = false;
				}
				lastAngryMotion = now;
			}
		}
		pointer = {x, y, at: now};
		pointerInWindow = true;
	}, {signal, passive: true});
	const stopPointerTracking = () => {
		pointerInWindow = false;
		lastMotion = -Infinity;
		lastAnnoyedMotion = -Infinity;
	};
	document.documentElement.addEventListener('pointerleave', event => {
		if (event.pointerType === 'mouse') stopPointerTracking();
	}, {signal});
	addEventListener('blur', stopPointerTracking, {signal});
	scheduleFrame();
	motionPreference.addEventListener('change', () => {
		cancelAnimationFrame(frame);
		clearTimeout(timer);
		clearTimeout(quietTimer);
		observer.disconnect();
		interaction.abort();
		image.style.removeProperty('visibility');
		wrapper.replaceWith(image);
	}, {once: true});
})();
