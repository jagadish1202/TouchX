import { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries, LineSeries, LineStyle } from 'lightweight-charts';
import { calculateEMA, calculateRSI, calculateCPR, calculateBollingerBands } from './chart/ChartIndicators';
import ContextMenu from './ContextMenu';
import DrawingSettingsModal from './DrawingSettingsModal';
import AutoScaleButton from './chart/AutoScaleButton';

export default function LightweightChart({
  candlesData = [],
  theme = 'dark',
  isPageMode = false,
  height = 300,
  indicatorSettings = {},
  drawings = [],
  onAddDrawing = () => { },
  onUpdateDrawing = () => { },
  selectedDrawingId = null,
  setSelectedDrawingId = () => { },
  isDrawingsLocked = false,
  onDeleteDrawing = () => { },
  onReorderDrawings = () => { },
  activeTool = 'crosshair',
  setActiveTool = () => { },
  updateOHLC = () => { },
  isFullscreenMode = false,
  chartRef,
  seriesRef,
  canvasRef: propCanvasRef,
  currentCandleRef = { current: null },
  ltp = 0,
  chartDataRefreshKey = 0,
}) {
  const localCanvasRef = useRef(null);
  const canvasRef = propCanvasRef || localCanvasRef;
  const containerRef = useRef(null);
  const dragRef = useRef(null); // Ref to hold dragging state: { drawingId, handle, originalDrawing, startMouseX, startMouseY }
  const drawingInProgressRef = useRef(null); // For multi-point drawings: { type: 'trend', startTime, startPrice }
  const previewMousePosRef = useRef(null); // { mouseX, mouseY }
  const prevFirstTimestampRef = useRef(null);

  // Sync refs to avoid stale closures in event listeners
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;

  const selectedDrawingIdRef = useRef(selectedDrawingId);
  selectedDrawingIdRef.current = selectedDrawingId;

  const isDrawingsLockedRef = useRef(isDrawingsLocked);
  isDrawingsLockedRef.current = isDrawingsLocked;

  const onDeleteDrawingRef = useRef(onDeleteDrawing);
  onDeleteDrawingRef.current = onDeleteDrawing;

  const onReorderDrawingsRef = useRef(onReorderDrawings);
  onReorderDrawingsRef.current = onReorderDrawings;

  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;

  // Context Menu and Settings Modal States
  const [contextMenuPos, setContextMenuPos] = useState(null);
  const [contextMenuDrawingId, setContextMenuDrawingId] = useState(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsModalDrawing, setSettingsModalDrawing] = useState(null);
  const [isPriceScaleAuto, setIsPriceScaleAuto] = useState(true);

  const handleDuplicateDrawing = (id) => {
    const drawing = drawingsRef.current.find(d => d.id === id);
    if (drawing) {
      const duplicate = {
        ...drawing,
        id: Date.now(),
        price: drawing.price ? drawing.price * 0.995 : undefined,
        endPrice: drawing.endPrice ? drawing.endPrice * 0.995 : undefined,
        targetPrice: drawing.targetPrice ? drawing.targetPrice * 0.995 : undefined,
        stopPrice: drawing.stopPrice ? drawing.stopPrice * 0.995 : undefined,
      };
      onAddDrawing(duplicate);
    }
  };

  const handleToggleLockDrawing = (id) => {
    const drawing = drawingsRef.current.find(d => d.id === id);
    if (drawing) {
      onUpdateDrawing(id, { ...drawing, isLocked: !drawing.isLocked });
    }
  };

  const handleBringToFront = (id) => {
    const list = [...drawingsRef.current];
    const idx = list.findIndex(d => d.id === id);
    if (idx !== -1) {
      const [item] = list.splice(idx, 1);
      list.push(item);
      onReorderDrawingsRef.current(list);
    }
  };

  const handleSendToBack = (id) => {
    const list = [...drawingsRef.current];
    const idx = list.findIndex(d => d.id === id);
    if (idx !== -1) {
      const [item] = list.splice(idx, 1);
      list.unshift(item);
      onReorderDrawingsRef.current(list);
    }
  };

  const candlesDataRef = useRef(candlesData);
  candlesDataRef.current = candlesData;

  const ema9SeriesRef = useRef(null);
  const ema20SeriesRef = useRef(null);
  const ema50SeriesRef = useRef(null);
  const ema200SeriesRef = useRef(null);
  const rsiSeriesRef = useRef(null);
  const bbUpperSeriesRef = useRef(null);
  const bbMiddleSeriesRef = useRef(null);
  const bbLowerSeriesRef = useRef(null);
  const cprPivotSeriesRef = useRef(null);
  const cprTcSeriesRef = useRef(null);
  const cprBcSeriesRef = useRef(null);
  const cprR1SeriesRef = useRef(null);
  const cprR2SeriesRef = useRef(null);
  const cprR3SeriesRef = useRef(null);
  const cprS1SeriesRef = useRef(null);
  const cprS2SeriesRef = useRef(null);
  const cprS3SeriesRef = useRef(null);

  const isLight = theme === 'light';
  const isTeal = theme === 'teal';

  const chartBg = isLight ? '#ffffff' : isTeal ? '#02262b' : '#0e0e0e';
  const chartTextColor = isLight ? '#2d3748' : isTeal ? '#b9fbf8' : '#a0aec0';
  const chartGridColor = isLight ? '#f1f5f9' : isTeal ? '#0f858b' : '#161616';
  const chartBorderColor = isLight ? '#e2e8f0' : isTeal ? '#0f858b' : '#2d3748';

  const drawAllDrawings = () => {
    const activeChart = chartRef.current;
    const activeSeries = seriesRef.current;
    const activeCanvas = canvasRef.current;

    if (!activeChart || !activeSeries || !activeCanvas) return;

    const ctx = activeCanvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = activeCanvas.getBoundingClientRect();

    activeCanvas.width = rect.width * dpr;
    activeCanvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, rect.width, rect.height);

    const currentDrawings = drawingsRef.current || [];
    const currentSelectedDrawingId = selectedDrawingIdRef.current;

    currentDrawings.forEach((drawing) => {
      let x = null;
      if (drawing.time) {
        x = resolveCoordinateFromTime(activeChart, drawing.time);
      }

      let y = null;
      if (drawing.price) {
        y = activeSeries.priceToCoordinate(drawing.price);
      }

      ctx.save();

      const isSelected = currentSelectedDrawingId === drawing.id;

      if (drawing.type === 'horizontal' && y !== null) {
        ctx.strokeStyle = isSelected ? 'var(--blue)' : '#2196F3';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(rect.width, y);
        ctx.stroke();

        if (isSelected) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = 'var(--blue)';
          ctx.lineWidth = 1.5;
          // left anchor
          ctx.beginPath();
          ctx.arc(30, y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // middle anchor
          ctx.beginPath();
          ctx.arc(rect.width / 2, y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // right anchor
          ctx.beginPath();
          ctx.arc(rect.width - 30, y, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      else if (drawing.type === 'vertical' && x !== null) {
        ctx.strokeStyle = isSelected ? 'var(--blue)' : '#9C27B0';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, rect.height);
        ctx.stroke();

        if (isSelected) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = 'var(--blue)';
          ctx.lineWidth = 1.5;
          // top anchor
          ctx.beginPath();
          ctx.arc(x, 30, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // middle anchor
          ctx.beginPath();
          ctx.arc(x, rect.height / 2, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // bottom anchor
          ctx.beginPath();
          ctx.arc(x, rect.height - 30, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      else if (drawing.type === 'long' && x !== null && y !== null) {
        const targetY = activeSeries.priceToCoordinate(drawing.targetPrice);
        const stopY = activeSeries.priceToCoordinate(drawing.stopPrice);

        if (targetY !== null && stopY !== null) {
          const x2 = drawing.endTime ? resolveCoordinateFromTime(activeChart, drawing.endTime) : null;
          const width = (x2 !== null && x2 > x) ? (x2 - x) : 140;
          const boxX = x;

          // Target (Green)
          ctx.fillStyle = isSelected ? 'rgba(38, 166, 154, 0.28)' : 'rgba(38, 166, 154, 0.22)';
          ctx.strokeStyle = '#26a69a';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.beginPath();
          ctx.rect(boxX, targetY, width, y - targetY);
          ctx.fill();
          ctx.stroke();

          // Stop (Red)
          ctx.fillStyle = isSelected ? 'rgba(239, 83, 80, 0.28)' : 'rgba(239, 83, 80, 0.22)';
          ctx.strokeStyle = '#ef5350';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.beginPath();
          ctx.rect(boxX, y, width, stopY - y);
          ctx.fill();
          ctx.stroke();

          // Entry Line
          ctx.strokeStyle = isSelected ? 'var(--blue)' : (isLight ? '#0f172a' : '#ffffff');
          ctx.lineWidth = isSelected ? 2.5 : 1.5;
          ctx.setLineDash(isSelected ? [] : [4, 4]);
          ctx.beginPath();
          ctx.moveTo(boxX, y);
          ctx.lineTo(boxX + width, y);
          ctx.stroke();
          ctx.restore();
          ctx.save();

          // Calculate Risk/Reward Ratio and Values
          const risk = Math.abs(drawing.price - drawing.stopPrice);
          const reward = Math.abs(drawing.targetPrice - drawing.price);
          const ratio = risk > 0 ? (reward / risk).toFixed(2) : 'N/A';
          const targetPercent = (reward / drawing.price) * 100;
          const stopPercent = (risk / drawing.price) * 100;

          const tickSize = 0.05;
          const targetTicks = Math.round(reward / tickSize);
          const stopTicks = Math.round(risk / tickSize);

          const riskAmount = 750; // default mock risk amount
          const qty = risk > 0 ? (riskAmount / risk) : 0;
          const targetAmount = qty * reward;

          // Reusable capsule drawing helper
          const drawCapsuleLabel = (textLines, centerX, centerY, bgColor, textColor = '#ffffff', fontSize = 9) => {
            ctx.save();
            ctx.font = `bold ${fontSize}px sans-serif`;
            
            let maxTextWidth = 0;
            textLines.forEach(line => {
              const w = ctx.measureText(line).width;
              if (w > maxTextWidth) maxTextWidth = w;
            });
            
            const paddingX = 8;
            const paddingY = 4;
            const lineHeight = fontSize + 4;
            const rectWidth = maxTextWidth + paddingX * 2;
            const rectHeight = textLines.length * lineHeight + paddingY * 2;
            const rectX = centerX - rectWidth / 2;
            const rectY = centerY - rectHeight / 2;
            
            ctx.fillStyle = bgColor;
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(rectX, rectY, rectWidth, rectHeight, 4);
            } else {
              ctx.rect(rectX, rectY, rectWidth, rectHeight);
            }
            ctx.fill();
            
            ctx.fillStyle = textColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            textLines.forEach((line, index) => {
              const lineY = rectY + paddingY + index * lineHeight + lineHeight / 2;
              ctx.fillText(line, centerX, lineY);
            });
            
            ctx.restore();
          };

          // Draw target and stop labels at their respective boundary lines only when selected
          if (isSelected) {
            const centerX = boxX + (width / 2);
            drawCapsuleLabel(
              [`Target: ${reward.toFixed(2)} (${targetPercent.toFixed(3)}%) ${targetTicks.toLocaleString()}, Amount: ${targetAmount.toFixed(2)}`],
              centerX,
              targetY,
              '#26a69a'
            );

            drawCapsuleLabel(
              [`Stop: ${risk.toFixed(2)} (${stopPercent.toFixed(3)}%) ${stopTicks.toLocaleString()}, Amount: ${riskAmount.toFixed(2)}`],
              centerX,
              stopY,
              '#ef5350'
            );

            // Center closed PnL and risk reward ratio banner in the middle of entry line
            drawCapsuleLabel(
              [
                `Closed PnL: -${risk.toFixed(2)}, Qty: ${qty.toFixed(3)}`,
                `Risk/reward ratio: ${ratio}`
              ],
              centerX,
              y,
              'rgba(239, 83, 80, 0.95)'
            );
          }

          // Draw Right Price Scale Labels
          const drawPriceTag = (val, yVal, bgColor) => {
            ctx.fillStyle = bgColor;
            ctx.beginPath();
            ctx.moveTo(rect.width - 62, yVal);
            ctx.lineTo(rect.width - 56, yVal - 8);
            ctx.lineTo(rect.width, yVal - 8);
            ctx.lineTo(rect.width, yVal + 8);
            ctx.lineTo(rect.width - 56, yVal + 8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(val.toFixed(2), rect.width - 31, yVal);
          };

          drawPriceTag(drawing.targetPrice, targetY, '#26a69a');
          drawPriceTag(drawing.price, y, '#475569');
          drawPriceTag(drawing.stopPrice, stopY, '#ef5350');

          if (isSelected) {
            const drawSquareHandle = (hx, hy) => {
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = 'var(--blue)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.rect(hx - 3, hy - 3, 6, 6);
              ctx.fill();
              ctx.stroke();
            };
            drawSquareHandle(boxX, targetY);
            drawSquareHandle(boxX + width, targetY);
            drawSquareHandle(boxX, y);
            drawSquareHandle(boxX + width, y);
            drawSquareHandle(boxX, stopY);
            drawSquareHandle(boxX + width, stopY);
          }
        }
      }
      else if (drawing.type === 'short' && x !== null && y !== null) {
        const targetY = activeSeries.priceToCoordinate(drawing.targetPrice);
        const stopY = activeSeries.priceToCoordinate(drawing.stopPrice);

        if (targetY !== null && stopY !== null) {
          const x2 = drawing.endTime ? resolveCoordinateFromTime(activeChart, drawing.endTime) : null;
          const width = (x2 !== null && x2 > x) ? (x2 - x) : 140;
          const boxX = x;

          // Stop (Red)
          ctx.fillStyle = isSelected ? 'rgba(239, 83, 80, 0.28)' : 'rgba(239, 83, 80, 0.22)';
          ctx.strokeStyle = '#ef5350';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.beginPath();
          ctx.rect(boxX, stopY, width, y - stopY);
          ctx.fill();
          ctx.stroke();

          // Target (Green)
          ctx.fillStyle = isSelected ? 'rgba(38, 166, 154, 0.28)' : 'rgba(38, 166, 154, 0.22)';
          ctx.strokeStyle = '#26a69a';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.beginPath();
          ctx.rect(boxX, y, width, targetY - y);
          ctx.fill();
          ctx.stroke();

          // Entry Line
          ctx.strokeStyle = isSelected ? 'var(--blue)' : (isLight ? '#0f172a' : '#ffffff');
          ctx.lineWidth = isSelected ? 2.5 : 1.5;
          ctx.setLineDash(isSelected ? [] : [4, 4]);
          ctx.beginPath();
          ctx.moveTo(boxX, y);
          ctx.lineTo(boxX + width, y);
          ctx.stroke();
          ctx.restore();
          ctx.save();

          // Calculate Risk/Reward Ratio and Values
          const risk = Math.abs(drawing.stopPrice - drawing.price);
          const reward = Math.abs(drawing.price - drawing.targetPrice);
          const ratio = risk > 0 ? (reward / risk).toFixed(2) : 'N/A';
          const targetPercent = (reward / drawing.price) * 100;
          const stopPercent = (risk / drawing.price) * 100;

          const tickSize = 0.05;
          const targetTicks = Math.round(reward / tickSize);
          const stopTicks = Math.round(risk / tickSize);

          const riskAmount = 750; // default mock risk amount
          const qty = risk > 0 ? (riskAmount / risk) : 0;
          const targetAmount = qty * reward;

          // Reusable capsule drawing helper
          const drawCapsuleLabel = (textLines, centerX, centerY, bgColor, textColor = '#ffffff', fontSize = 9) => {
            ctx.save();
            ctx.font = `bold ${fontSize}px sans-serif`;
            
            let maxTextWidth = 0;
            textLines.forEach(line => {
              const w = ctx.measureText(line).width;
              if (w > maxTextWidth) maxTextWidth = w;
            });
            
            const paddingX = 8;
            const paddingY = 4;
            const lineHeight = fontSize + 4;
            const rectWidth = maxTextWidth + paddingX * 2;
            const rectHeight = textLines.length * lineHeight + paddingY * 2;
            const rectX = centerX - rectWidth / 2;
            const rectY = centerY - rectHeight / 2;
            
            ctx.fillStyle = bgColor;
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(rectX, rectY, rectWidth, rectHeight, 4);
            } else {
              ctx.rect(rectX, rectY, rectWidth, rectHeight);
            }
            ctx.fill();
            
            ctx.fillStyle = textColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            textLines.forEach((line, index) => {
              const lineY = rectY + paddingY + index * lineHeight + lineHeight / 2;
              ctx.fillText(line, centerX, lineY);
            });
            
            ctx.restore();
          };

          // Draw target and stop labels at their respective boundary lines only when selected
          if (isSelected) {
            const centerX = boxX + (width / 2);
            drawCapsuleLabel(
              [`Target: ${reward.toFixed(2)} (${targetPercent.toFixed(3)}%) ${targetTicks.toLocaleString()}, Amount: ${targetAmount.toFixed(2)}`],
              centerX,
              targetY,
              '#26a69a'
            );

            drawCapsuleLabel(
              [`Stop: ${risk.toFixed(2)} (${stopPercent.toFixed(3)}%) ${stopTicks.toLocaleString()}, Amount: ${riskAmount.toFixed(2)}`],
              centerX,
              stopY,
              '#ef5350'
            );

            // Center closed PnL and risk reward ratio banner in the middle of entry line
            drawCapsuleLabel(
              [
                `Closed PnL: -${risk.toFixed(2)}, Qty: ${qty.toFixed(3)}`,
                `Risk/reward ratio: ${ratio}`
              ],
              centerX,
              y,
              'rgba(239, 83, 80, 0.95)'
            );
          }

          // Draw Right Price Scale Labels
          const drawPriceTag = (val, yVal, bgColor) => {
            ctx.fillStyle = bgColor;
            ctx.beginPath();
            ctx.moveTo(rect.width - 62, yVal);
            ctx.lineTo(rect.width - 56, yVal - 8);
            ctx.lineTo(rect.width, yVal - 8);
            ctx.lineTo(rect.width, yVal + 8);
            ctx.lineTo(rect.width - 56, yVal + 8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(val.toFixed(2), rect.width - 31, yVal);
          };

          drawPriceTag(drawing.stopPrice, stopY, '#ef5350');
          drawPriceTag(drawing.price, y, '#475569');
          drawPriceTag(drawing.targetPrice, targetY, '#26a69a');

          if (isSelected) {
            const drawSquareHandle = (hx, hy) => {
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = 'var(--blue)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.rect(hx - 3, hy - 3, 6, 6);
              ctx.fill();
              ctx.stroke();
            };
            drawSquareHandle(boxX, targetY);
            drawSquareHandle(boxX + width, targetY);
            drawSquareHandle(boxX, y);
            drawSquareHandle(boxX + width, y);
            drawSquareHandle(boxX, stopY);
            drawSquareHandle(boxX + width, stopY);
          }
        }
      }
      else if (drawing.type === 'rectangle' && x !== null && y !== null) {
        const x2 = drawing.endTime ? resolveCoordinateFromTime(activeChart, drawing.endTime) : null;
        const y2 = drawing.endPrice ? activeSeries.priceToCoordinate(drawing.endPrice) : null;

        if (x2 !== null && y2 !== null) {
          ctx.fillStyle = isSelected ? 'rgba(33, 150, 243, 0.25)' : 'rgba(33, 150, 243, 0.12)';
          ctx.strokeStyle = isSelected ? 'var(--blue)' : (drawing.color || '#2196F3');
          ctx.lineWidth = isSelected ? 2.5 : (drawing.lineWidth || 1.5);
          ctx.beginPath();
          ctx.rect(x, y, x2 - x, y2 - y);
          ctx.fill();
          ctx.stroke();

          if (isSelected) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = 'var(--blue)';
            ctx.lineWidth = 1.5;

            const handles = [
              // Corners
              { cx: x, cy: y },
              { cx: x2, cy: y },
              { cx: x, cy: y2 },
              { cx: x2, cy: y2 },
              // Sides
              { cx: (x + x2) / 2, cy: y },
              { cx: (x + x2) / 2, cy: y2 },
              { cx: x, cy: (y + y2) / 2 },
              { cx: x2, cy: (y + y2) / 2 }
            ];

            handles.forEach(h => {
              ctx.beginPath();
              ctx.arc(h.cx, h.cy, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });
          }
        }
      }
      else if (drawing.type === 'trend' && x !== null && y !== null) {
        const x2 = drawing.endTime ? resolveCoordinateFromTime(activeChart, drawing.endTime) : null;
        const y2 = drawing.endPrice ? activeSeries.priceToCoordinate(drawing.endPrice) : null;

        if (x2 !== null && y2 !== null) {
          ctx.strokeStyle = isSelected ? 'var(--blue)' : (drawing.color || '#2196F3');
          ctx.lineWidth = isSelected ? 2.5 : (drawing.lineWidth || 2);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          if (isSelected) {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = 'var(--blue)';
            ctx.lineWidth = 1.5;

            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x2, y2, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }
      else if (drawing.type === 'text' && x !== null && y !== null) {
        ctx.fillStyle = drawing.color || (isLight ? '#0f172a' : '#ffffff');
        ctx.font = `bold ${drawing.fontSize || 13}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(drawing.text || 'Text', x, y);

        if (isSelected) {
          const textMetrics = ctx.measureText(drawing.text || 'Text');
          ctx.strokeStyle = 'var(--blue)';
          ctx.lineWidth = 1.0;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.rect(x - 4, y - 10, textMetrics.width + 8, 20);
          ctx.stroke();
        }
      }

      ctx.restore();
    });

    // Draw live trend preview if drawing in progress
    if (drawingInProgressRef.current && drawingInProgressRef.current.type === 'trend' && previewMousePosRef.current) {
      const startX = resolveCoordinateFromTime(activeChart, drawingInProgressRef.current.startTime);
      const startY = activeSeries.priceToCoordinate(drawingInProgressRef.current.startPrice);
      const endX = previewMousePosRef.current.mouseX;
      const endY = previewMousePosRef.current.mouseY;

      if (startX !== null && startY !== null) {
        ctx.save();
        ctx.strokeStyle = 'var(--blue)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'var(--blue)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(startX, startY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  const getDrawingAtPosition = (mouseX, mouseY) => {
    const activeChart = chartRef.current;
    const activeSeries = seriesRef.current;
    if (!activeChart || !activeSeries) return null;

    const currentDrawings = drawingsRef.current || [];
    for (let i = currentDrawings.length - 1; i >= 0; i--) {
      const d = currentDrawings[i];
      let x = d.time ? resolveCoordinateFromTime(activeChart, d.time) : null;
      let y = d.price ? activeSeries.priceToCoordinate(d.price) : null;

      if (d.type === 'horizontal' && y !== null) {
        if (Math.abs(mouseY - y) < 8) {
          return { drawing: d, handle: 'move' };
        }
      }
      else if (d.type === 'vertical' && x !== null) {
        if (Math.abs(mouseX - x) < 8) {
          return { drawing: d, handle: 'move' };
        }
      }
      else if ((d.type === 'long' || d.type === 'short') && x !== null && y !== null) {
        const targetY = activeSeries.priceToCoordinate(d.targetPrice);
        const stopY = activeSeries.priceToCoordinate(d.stopPrice);

        if (targetY !== null && stopY !== null) {
          const x2 = d.endTime ? resolveCoordinateFromTime(activeChart, d.endTime) : null;
          const width = (x2 !== null && x2 > x) ? (x2 - x) : 140;

          // Check corner/edge handles first (high priority for resizing)
          // Top edge handles
          if (Math.abs(mouseY - targetY) < 8) {
            if (Math.abs(mouseX - x) < 8) return { drawing: d, handle: 'topLeft' };
            if (Math.abs(mouseX - (x + width)) < 8) return { drawing: d, handle: 'topRight' };
          }
          // Entry level handles
          if (Math.abs(mouseY - y) < 8) {
            if (Math.abs(mouseX - x) < 8) return { drawing: d, handle: 'middleLeft' };
            if (Math.abs(mouseX - (x + width)) < 8) return { drawing: d, handle: 'middleRight' };
          }
          // Bottom edge handles
          if (Math.abs(mouseY - stopY) < 8) {
            if (Math.abs(mouseX - x) < 8) return { drawing: d, handle: 'bottomLeft' };
            if (Math.abs(mouseX - (x + width)) < 8) return { drawing: d, handle: 'bottomRight' };
          }

          // Check click on lines
          if (mouseX >= x && mouseX <= x + width) {
            if (Math.abs(mouseY - targetY) < 5) return { drawing: d, handle: 'target' };
            if (Math.abs(mouseY - y) < 5) return { drawing: d, handle: 'entry' };
            if (Math.abs(mouseY - stopY) < 5) return { drawing: d, handle: 'stop' };

            // Check click inside body
            const minY = Math.min(targetY, stopY, y);
            const maxY = Math.max(targetY, stopY, y);
            if (mouseY >= minY && mouseY <= maxY) {
              return { drawing: d, handle: 'move' };
            }
          }
        }
      }
      else if (d.type === 'trend' && x !== null && y !== null) {
        const x2 = d.endTime ? resolveCoordinateFromTime(activeChart, d.endTime) : null;
        const y2 = d.endPrice ? activeSeries.priceToCoordinate(d.endPrice) : null;

        if (x2 !== null && y2 !== null) {
          // Check handles first
          const distStart = Math.hypot(mouseX - x, mouseY - y);
          const distEnd = Math.hypot(mouseX - x2, mouseY - y2);

          if (distStart < 8) {
            return { drawing: d, handle: 'start' };
          }
          if (distEnd < 8) {
            return { drawing: d, handle: 'end' };
          }

          // Check line segment distance
          const A = mouseX - x;
          const B = mouseY - y;
          const C = x2 - x;
          const D = y2 - y;

          const dot = A * C + B * D;
          const lenSq = C * C + D * D;
          let param = -1;
          if (lenSq !== 0) param = dot / lenSq;

          let xx, yy;
          if (param < 0) {
            xx = x;
            yy = y;
          } else if (param > 1) {
            xx = x2;
            yy = y2;
          } else {
            xx = x + param * C;
            yy = y + param * D;
          }

          const distance = Math.hypot(mouseX - xx, mouseY - yy);
          if (distance < 8) {
            return { drawing: d, handle: 'move' };
          }
        }
      }
      else if (d.type === 'text' && x !== null && y !== null) {
        // Measure approx bounding box of text
        const width = 120;
        if (mouseX >= x && mouseX <= x + width && mouseY >= y - 12 && mouseY <= y + 12) {
          return { drawing: d, handle: 'move' };
        }
      }
      else if (d.type === 'rectangle' && x !== null && y !== null) {
        const x2 = d.endTime ? resolveCoordinateFromTime(activeChart, d.endTime) : null;
        const y2 = d.endPrice ? activeSeries.priceToCoordinate(d.endPrice) : null;

        if (x2 !== null && y2 !== null) {
          // Check corner handles first (highest priority for precise sizing)
          if (Math.abs(mouseX - x) < 8 && Math.abs(mouseY - y) < 8) {
            return { drawing: d, handle: 'topLeft' };
          }
          if (Math.abs(mouseX - x2) < 8 && Math.abs(mouseY - y) < 8) {
            return { drawing: d, handle: 'topRight' };
          }
          if (Math.abs(mouseX - x) < 8 && Math.abs(mouseY - y2) < 8) {
            return { drawing: d, handle: 'bottomLeft' };
          }
          if (Math.abs(mouseX - x2) < 8 && Math.abs(mouseY - y2) < 8) {
            return { drawing: d, handle: 'bottomRight' };
          }

          // Check side/edge handles (medium priority)
          if (Math.abs(mouseX - (x + x2) / 2) < 8 && Math.abs(mouseY - y) < 8) {
            return { drawing: d, handle: 'topSide' };
          }
          if (Math.abs(mouseX - (x + x2) / 2) < 8 && Math.abs(mouseY - y2) < 8) {
            return { drawing: d, handle: 'bottomSide' };
          }
          if (Math.abs(mouseX - x) < 8 && Math.abs(mouseY - (y + y2) / 2) < 8) {
            return { drawing: d, handle: 'leftSide' };
          }
          if (Math.abs(mouseX - x2) < 8 && Math.abs(mouseY - (y + y2) / 2) < 8) {
            return { drawing: d, handle: 'rightSide' };
          }

          const minX = Math.min(x, x2);
          const maxX = Math.max(x, x2);
          const minY = Math.min(y, y2);
          const maxY = Math.max(y, y2);

          // Check click near border lines
          if (mouseX >= minX && mouseX <= maxX) {
            if (Math.abs(mouseY - y) < 6) return { drawing: d, handle: 'topSide' };
            if (Math.abs(mouseY - y2) < 6) return { drawing: d, handle: 'bottomSide' };
          }
          if (mouseY >= minY && mouseY <= maxY) {
            if (Math.abs(mouseX - x) < 6) return { drawing: d, handle: 'leftSide' };
            if (Math.abs(mouseX - x2) < 6) return { drawing: d, handle: 'rightSide' };
          }

          // Check click inside body for moving
          if (mouseX >= minX && mouseX <= maxX && mouseY >= minY && mouseY <= maxY) {
            return { drawing: d, handle: 'move' };
          }
        }
      }
    }
    return null;
  };

  const getLastCandle = () => {
    const currentCandles = candlesDataRef.current || candlesData;
    if (currentCandles.length === 0) return null;
    const historicalLast = currentCandles[currentCandles.length - 1];
    const liveLast = currentCandleRef?.current;
    if (liveLast && liveLast.time) {
      if (typeof liveLast.time === typeof historicalLast.time) {
        if (liveLast.time >= historicalLast.time) {
          return liveLast;
        }
      } else {
        return liveLast;
      }
    }
    return historicalLast;
  };

  const resolveTimeFromCoordinate = (activeChart, mouseX) => {
    const currentCandles = candlesDataRef.current || candlesData;
    if (!activeChart || currentCandles.length === 0) return null;
    let time = activeChart.timeScale().coordinateToTime(mouseX);
    if (time === null) {
      const lastCandle = getLastCandle();
      if (!lastCandle) return null;
      const lastCandleX = activeChart.timeScale().timeToCoordinate(lastCandle.time);
      if (lastCandleX !== null && mouseX > lastCandleX) {
        const timeType = typeof lastCandle.time;
        if (timeType === 'number') {
          let gap = 300;
          if (currentCandles.length >= 2) {
            const t1 = currentCandles[currentCandles.length - 1].time;
            const t2 = currentCandles[currentCandles.length - 2].time;
            gap = Math.abs(t1 - t2) || 300;
          }
          let candleWidth = 10;
          if (currentCandles.length >= 2) {
            const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 1].time);
            const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 2].time);
            if (x1 !== null && x2 !== null) {
              candleWidth = Math.abs(x1 - x2) || 10;
            }
          }
          const candlesRight = Math.round((mouseX - lastCandleX) / candleWidth);
          time = lastCandle.time + (candlesRight * gap);
        } else if (timeType === 'string') {
          const lastDate = new Date(lastCandle.time);
          let candleWidth = 10;
          if (currentCandles.length >= 2) {
            const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 1].time);
            const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 2].time);
            if (x1 !== null && x2 !== null) {
              candleWidth = Math.abs(x1 - x2) || 10;
            }
          }
          const candlesRight = Math.round((mouseX - lastCandleX) / candleWidth);
          lastDate.setDate(lastDate.getDate() + candlesRight);
          const yyyy = lastDate.getFullYear();
          const mm = String(lastDate.getMonth() + 1).padStart(2, '0');
          const dd = String(lastDate.getDate()).padStart(2, '0');
          time = `${yyyy}-${mm}-${dd}`;
        } else {
          time = lastCandle.time;
        }
      } else {
        const firstCandle = currentCandles[0];
        const firstCandleX = activeChart.timeScale().timeToCoordinate(firstCandle.time);
        if (firstCandleX !== null && mouseX < firstCandleX) {
          const timeType = typeof firstCandle.time;
          if (timeType === 'number') {
            let gap = 300;
            if (currentCandles.length >= 2) {
              const t1 = currentCandles[1].time;
              const t2 = currentCandles[0].time;
              gap = Math.abs(t1 - t2) || 300;
            }
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[0].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const candlesLeft = Math.round((firstCandleX - mouseX) / candleWidth);
            time = firstCandle.time - (candlesLeft * gap);
          } else if (timeType === 'string') {
            const firstDate = new Date(firstCandle.time);
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[0].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const candlesLeft = Math.round((firstCandleX - mouseX) / candleWidth);
            firstDate.setDate(firstDate.getDate() - candlesLeft);
            const yyyy = firstDate.getFullYear();
            const mm = String(firstDate.getMonth() + 1).padStart(2, '0');
            const dd = String(firstDate.getDate()).padStart(2, '0');
            time = `${yyyy}-${mm}-${dd}`;
          } else {
            time = firstCandle.time;
          }
        }
      }
    }
    return time;
  };

  const resolveCoordinateFromTime = (activeChart, time) => {
    const currentCandles = candlesDataRef.current || candlesData;
    if (!activeChart || currentCandles.length === 0 || time === null || time === undefined) return null;
    let x = activeChart.timeScale().timeToCoordinate(time);
    if (x === null) {
      const lastCandle = getLastCandle();
      if (!lastCandle) return null;
      const lastCandleX = activeChart.timeScale().timeToCoordinate(lastCandle.time);
      if (lastCandleX !== null) {
        const timeType = typeof lastCandle.time;
        if (timeType === 'number') {
          let gap = 300;
          if (currentCandles.length >= 2) {
            const t1 = currentCandles[currentCandles.length - 1].time;
            const t2 = currentCandles[currentCandles.length - 2].time;
            gap = Math.abs(t1 - t2) || 300;
          }
          if (time > lastCandle.time) {
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 2].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const diff = time - lastCandle.time;
            const candlesRight = diff / gap;
            x = lastCandleX + (candlesRight * candleWidth);
          }
        } else if (timeType === 'string') {
          if (time > lastCandle.time) {
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[currentCandles.length - 2].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const d1 = new Date(time);
            const d2 = new Date(lastCandle.time);
            const diffDays = Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
            x = lastCandleX + (diffDays * candleWidth);
          }
        }
      }
      
      const firstCandle = currentCandles[0];
      const firstCandleX = activeChart.timeScale().timeToCoordinate(firstCandle.time);
      if (firstCandleX !== null) {
        const timeType = typeof firstCandle.time;
        if (timeType === 'number') {
          let gap = 300;
          if (currentCandles.length >= 2) {
            const t1 = currentCandles[1].time;
            const t2 = currentCandles[0].time;
            gap = Math.abs(t1 - t2) || 300;
          }
          if (time < firstCandle.time) {
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[0].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const diff = firstCandle.time - time;
            const candlesLeft = diff / gap;
            x = firstCandleX - (candlesLeft * candleWidth);
          }
        } else if (timeType === 'string') {
          if (time < firstCandle.time) {
            let candleWidth = 10;
            if (currentCandles.length >= 2) {
              const x1 = activeChart.timeScale().timeToCoordinate(currentCandles[1].time);
              const x2 = activeChart.timeScale().timeToCoordinate(currentCandles[0].time);
              if (x1 !== null && x2 !== null) {
                candleWidth = Math.abs(x1 - x2) || 10;
              }
            }
            const d1 = new Date(firstCandle.time);
            const d2 = new Date(time);
            const diffDays = Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
            x = firstCandleX - (diffDays * candleWidth);
          }
        }
      }
    }
    return x;
  };

  const handleCanvasMouseDown = (e) => {
    const activeChart = chartRef.current;
    const activeSeries = seriesRef.current;
    const activeCanvas = canvasRef.current;

    console.log('[handleCanvasMouseDown] Mouse down registered. Tool:', activeToolRef.current);

    if (!activeChart || !activeSeries || !activeCanvas) {
      console.log('[handleCanvasMouseDown] Missing refs:', { chart: !!activeChart, series: !!activeSeries, canvas: !!activeCanvas });
      return;
    }

    const rect = activeCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    console.log('[handleCanvasMouseDown] Click coordinates:', { mouseX, mouseY, rect });

    const currentActiveTool = activeToolRef.current;

    if (currentActiveTool === 'select') {
      if (isDrawingsLockedRef.current) {
        console.log('[handleCanvasMouseDown] Drawings are locked. Ignoring select/drag.');
        return;
      }
      const match = getDrawingAtPosition(mouseX, mouseY);
      console.log('[handleCanvasMouseDown] Select match:', match);
      if (match) {
        if (match.drawing.isLocked) {
          // If the individual drawing is locked, only select it but do not set dragRef
          setSelectedDrawingId(match.drawing.id);
          return;
        }
        setSelectedDrawingId(match.drawing.id);
        dragRef.current = {
          drawingId: match.drawing.id,
          handle: match.handle,
          originalDrawing: { ...match.drawing },
          startMouseX: mouseX,
          startMouseY: mouseY
        };
        e.preventDefault();
      } else {
        setSelectedDrawingId(null);
      }
      return;
    }

    if (currentActiveTool === 'crosshair') return;

    const time = resolveTimeFromCoordinate(activeChart, mouseX);
    const price = activeSeries.coordinateToPrice(mouseY);
    console.log('[handleCanvasMouseDown] Resolved time/price:', { time, price });

    if (time === null || price === null || isNaN(price)) {
      console.log('[handleCanvasMouseDown] Invalid time or price coordinate. Aborting drawing.');
      return;
    }

    if (currentActiveTool === 'trend') {
      if (drawingInProgressRef.current === null) {
        drawingInProgressRef.current = {
          type: 'trend',
          startTime: time,
          startPrice: price
        };
        drawAllDrawings();
        return;
      } else {
        const newDrawing = {
          id: Date.now(),
          type: 'trend',
          time: drawingInProgressRef.current.startTime,
          price: drawingInProgressRef.current.startPrice,
          endTime: time,
          endPrice: price,
          color: 'var(--blue)',
          lineWidth: 2,
        };
        drawingInProgressRef.current = null;
        onAddDrawing(newDrawing);
        setActiveTool('crosshair');
        return;
      }
    }

    if (currentActiveTool === 'text') {
      const textVal = prompt('Enter annotation text:', 'Text Annotation');
      if (textVal === null) {
        setActiveTool('crosshair');
        return;
      }
      const newDrawing = {
        id: Date.now(),
        type: 'text',
        time,
        price,
        text: textVal || 'Annotation',
        color: isLight ? '#0f172a' : '#ffffff',
        fontSize: 14
      };
      onAddDrawing(newDrawing);
      setActiveTool('crosshair');
      return;
    }

    const newDrawing = {
      id: Date.now(),
      type: currentActiveTool,
      price,
      time,
      targetPrice: currentActiveTool === 'long' ? price * 1.02 : price * 0.98,
      stopPrice: currentActiveTool === 'long' ? price * 0.99 : price * 1.01,
      color: currentActiveTool === 'rectangle' ? 'var(--blue)' : undefined,
    };

    if (currentActiveTool === 'rectangle' || currentActiveTool === 'long' || currentActiveTool === 'short') {
      let endTime = time;
      const currentCandlesData = candlesDataRef.current || [];
      const timeIndex = currentCandlesData.findIndex(c => c.time === time);
      const shiftBars = currentActiveTool === 'rectangle' ? 8 : 12;
      if (timeIndex !== -1 && timeIndex + shiftBars < currentCandlesData.length) {
        endTime = currentCandlesData[timeIndex + shiftBars].time;
      } else if (typeof time === 'number') {
        const step = currentCandlesData.length >= 2 ? (Number(currentCandlesData[1].time) - Number(currentCandlesData[0].time)) : 60;
        endTime = time + shiftBars * step;
      }
      newDrawing.endTime = endTime;
      if (currentActiveTool === 'rectangle') {
        newDrawing.endPrice = price * 0.98;
      }
    }

    onAddDrawing(newDrawing);
    setActiveTool('crosshair');
  };

  const handleCanvasMouseMove = (e) => {
    const activeChart = chartRef.current;
    const activeSeries = seriesRef.current;
    const activeCanvas = canvasRef.current;
    if (!activeChart || !activeSeries || !activeCanvas) return;

    const rect = activeCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const currentActiveTool = activeToolRef.current;
    const currentCandlesData = candlesDataRef.current || [];

    if (drawingInProgressRef.current && drawingInProgressRef.current.type === 'trend') {
      previewMousePosRef.current = { mouseX, mouseY };
      drawAllDrawings();
      return;
    }

    if (dragRef.current) {
      const { drawingId, handle, originalDrawing, startMouseY, startMouseX } = dragRef.current;
      const newPrice = activeSeries.coordinateToPrice(mouseY);
      const newTime = resolveTimeFromCoordinate(activeChart, mouseX);

      if (newPrice !== null && !isNaN(newPrice)) {
        const startPrice = activeSeries.coordinateToPrice(startMouseY);
        const priceDelta = newPrice - startPrice;

        const updatedDrawing = { ...originalDrawing };

        if (handle === 'move') {
          if (updatedDrawing.type === 'horizontal') {
            updatedDrawing.price = newPrice;
          } else if (updatedDrawing.type === 'vertical') {
            if (newTime !== null) updatedDrawing.time = newTime;
          } else if (updatedDrawing.type === 'text') {
            updatedDrawing.price = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else if (updatedDrawing.type === 'trend') {
            const timeStart = originalDrawing.time;
            const timeEnd = originalDrawing.endTime;

            updatedDrawing.price = originalDrawing.price + priceDelta;
            updatedDrawing.endPrice = originalDrawing.endPrice + priceDelta;

            if (newTime !== null) {
              const origIndex = currentCandlesData.findIndex(c => c.time === timeStart);
              const newIndex = currentCandlesData.findIndex(c => c.time === newTime);
              if (origIndex !== -1 && newIndex !== -1) {
                const indexDelta = newIndex - origIndex;
                const endOrigIndex = currentCandlesData.findIndex(c => c.time === timeEnd);
                if (endOrigIndex !== -1) {
                  const newEndIndex = Math.min(currentCandlesData.length - 1, Math.max(0, endOrigIndex + indexDelta));
                  updatedDrawing.endTime = currentCandlesData[newEndIndex].time;
                }
                updatedDrawing.time = newTime;
              } else if (typeof timeStart === 'number' && typeof newTime === 'number') {
                const timeDelta = newTime - timeStart;
                updatedDrawing.time = newTime;
                updatedDrawing.endTime = timeEnd + timeDelta;
              } else {
                updatedDrawing.time = newTime;
              }
            }
          } else if (updatedDrawing.type === 'long' || updatedDrawing.type === 'short') {
            updatedDrawing.price = originalDrawing.price + priceDelta;
            updatedDrawing.targetPrice = originalDrawing.targetPrice + priceDelta;
            updatedDrawing.stopPrice = originalDrawing.stopPrice + priceDelta;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else if (updatedDrawing.type === 'rectangle') {
            updatedDrawing.price = originalDrawing.price + priceDelta;
            updatedDrawing.endPrice = originalDrawing.endPrice + priceDelta;

            if (newTime !== null) {
              const origIndex = currentCandlesData.findIndex(c => c.time === originalDrawing.time);
              const newIndex = currentCandlesData.findIndex(c => c.time === newTime);
              if (origIndex !== -1 && newIndex !== -1) {
                const indexDelta = newIndex - origIndex;
                const endOrigIndex = currentCandlesData.findIndex(c => c.time === originalDrawing.endTime);
                if (endOrigIndex !== -1) {
                  const newEndIndex = Math.min(currentCandlesData.length - 1, Math.max(0, endOrigIndex + indexDelta));
                  updatedDrawing.endTime = currentCandlesData[newEndIndex].time;
                }
                updatedDrawing.time = newTime;
              } else if (typeof originalDrawing.time === 'number' && typeof newTime === 'number') {
                const timeDelta = newTime - originalDrawing.time;
                updatedDrawing.time = newTime;
                updatedDrawing.endTime = originalDrawing.endTime + timeDelta;
              } else {
                updatedDrawing.time = newTime;
              }
            }
          }
        } else if (handle === 'start') {
          updatedDrawing.price = newPrice;
          if (newTime !== null) updatedDrawing.time = newTime;
        } else if (handle === 'end') {
          updatedDrawing.endPrice = newPrice;
          if (newTime !== null) updatedDrawing.endTime = newTime;
        } else if (handle === 'entry') {
          updatedDrawing.price = newPrice;
        } else if (handle === 'target') {
          updatedDrawing.targetPrice = newPrice;
        } else if (handle === 'stop') {
          updatedDrawing.stopPrice = newPrice;
        } else if (handle === 'topLeft') {
          if (updatedDrawing.type === 'long') {
            updatedDrawing.targetPrice = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else if (updatedDrawing.type === 'short') {
            updatedDrawing.stopPrice = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else {
            updatedDrawing.price = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          }
        } else if (handle === 'bottomRight') {
          if (updatedDrawing.type === 'long') {
            updatedDrawing.stopPrice = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          } else if (updatedDrawing.type === 'short') {
            updatedDrawing.targetPrice = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          } else {
            updatedDrawing.endPrice = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          }
        } else if (handle === 'topRight') {
          if (updatedDrawing.type === 'long') {
            updatedDrawing.targetPrice = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          } else if (updatedDrawing.type === 'short') {
            updatedDrawing.stopPrice = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          } else {
            updatedDrawing.price = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          }
        } else if (handle === 'bottomLeft') {
          if (updatedDrawing.type === 'long') {
            updatedDrawing.stopPrice = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else if (updatedDrawing.type === 'short') {
            updatedDrawing.targetPrice = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          } else {
            updatedDrawing.endPrice = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          }
        } else if (handle === 'middleLeft') {
          if (updatedDrawing.type === 'long' || updatedDrawing.type === 'short') {
            updatedDrawing.price = newPrice;
            if (newTime !== null) updatedDrawing.time = newTime;
          }
        } else if (handle === 'middleRight') {
          if (updatedDrawing.type === 'long' || updatedDrawing.type === 'short') {
            updatedDrawing.price = newPrice;
            if (newTime !== null) updatedDrawing.endTime = newTime;
          }
        } else if (handle === 'topSide') {
          updatedDrawing.price = newPrice;
        } else if (handle === 'bottomSide') {
          updatedDrawing.endPrice = newPrice;
        } else if (handle === 'leftSide') {
          if (newTime !== null) updatedDrawing.time = newTime;
        } else if (handle === 'rightSide') {
          if (newTime !== null) updatedDrawing.endTime = newTime;
        }

        onUpdateDrawing(drawingId, updatedDrawing);
      }
      return;
    }

    if (currentActiveTool === 'select') {
      const match = getDrawingAtPosition(mouseX, mouseY);
      if (match) {
        if (match.handle === 'move') {
          activeCanvas.style.cursor = 'move';
        } else if (['start', 'end', 'entry', 'target', 'stop', 'topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'topSide', 'bottomSide', 'leftSide', 'rightSide'].includes(match.handle)) {
          if (['topLeft', 'bottomRight'].includes(match.handle)) {
            activeCanvas.style.cursor = 'nwse-resize';
          } else if (['topRight', 'bottomLeft'].includes(match.handle)) {
            activeCanvas.style.cursor = 'nesw-resize';
          } else if (['leftSide', 'rightSide'].includes(match.handle)) {
            activeCanvas.style.cursor = 'ew-resize';
          } else if (['topSide', 'bottomSide', 'entry', 'target', 'stop'].includes(match.handle)) {
            activeCanvas.style.cursor = 'ns-resize';
          } else if (['start', 'end'].includes(match.handle)) {
            activeCanvas.style.cursor = 'crosshair';
          } else {
            activeCanvas.style.cursor = 'ns-resize';
          }
        }
      } else {
        activeCanvas.style.cursor = 'default';
      }
    }
  };

  const handleCanvasMouseUp = () => {
    dragRef.current = null;
  };

  const handleCanvasMouseLeave = () => {
    dragRef.current = null;
  };

  // Re-draw drawings when canvas size, selection, or data changes
  useEffect(() => {
    drawAllDrawings();
    const handle = requestAnimationFrame(() => {
      drawAllDrawings();
    });
    const timeout = setTimeout(() => {
      drawAllDrawings();
    }, 50);

    return () => {
      cancelAnimationFrame(handle);
      clearTimeout(timeout);
    };
  }, [drawings, selectedDrawingId, candlesData, ltp]);

  // Main lightweight-charts instantiation
  useEffect(() => {
    if (!containerRef.current) return;

    containerRef.current.innerHTML = ''; // Clear container

    if (candlesData.length === 0) return;

    const chartHeight = isPageMode ? (window.innerHeight - 36) : height;

    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth || 550,
      height: chartHeight,
      layout: {
        background: { type: 'solid', color: chartBg },
        backgroundColor: chartBg,
        textColor: chartTextColor,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: chartGridColor },
        horzLines: { color: chartGridColor },
      },
      crosshair: {
        mode: 0, // Normal
      },
      rightPriceScale: {
        borderColor: chartBorderColor,
      },
      timeScale: {
        borderColor: chartBorderColor,
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
    });

    series.setData(candlesData);
    chart.timeScale().fitContent();

    // Set initial OHLC
    const initialCandle = getLastCandle();
    if (initialCandle) {
      updateOHLC(initialCandle, isFullscreenMode, null);
    }

    chart.subscribeCrosshairMove((param) => {
      if (param.time) {
        const data = param.seriesData.get(series);
        if (data) {
          updateOHLC(data, isFullscreenMode, param.time);
        }
      } else {
        const lastCandle = getLastCandle();
        if (lastCandle) {
          updateOHLC(lastCandle, isFullscreenMode, null);
        }
      }
    });

    chart.subscribeClick(() => {
      setSelectedDrawingId(null);
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const timeScaleListener = () => {
      drawAllDrawings();
    };
    chart.timeScale().subscribeVisibleTimeRangeChange(timeScaleListener);

    const handleMouseInteraction = (e) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      if (relativeX > rect.width - 60) {
        setIsPriceScaleAuto(false);
      }
    };

    const handleDoubleClickInteraction = (e) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      if (relativeX > rect.width - 60) {
        setIsPriceScaleAuto(true);
      }
    };

    const containerEl = containerRef.current;
    if (containerEl) {
      containerEl.addEventListener('mousedown', handleMouseInteraction);
      containerEl.addEventListener('wheel', handleMouseInteraction);
      containerEl.addEventListener('dblclick', handleDoubleClickInteraction);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (entries.length === 0 || !entries[0].contentRect) return;
      const { width } = entries[0].contentRect;
      const currentHeight = isPageMode ? (window.innerHeight - 36) : height;
      chart.resize(width, currentHeight);
    });
    resizeObserver.observe(containerRef.current);

    const handleWindowResize = () => {
      if (isPageMode && containerRef.current) {
        chart.resize(containerRef.current.clientWidth, window.innerHeight - 36);
      }
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      if (containerEl) {
        containerEl.removeEventListener('mousedown', handleMouseInteraction);
        containerEl.removeEventListener('wheel', handleMouseInteraction);
        containerEl.removeEventListener('dblclick', handleDoubleClickInteraction);
      }
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      try {
        chart.timeScale().unsubscribeVisibleTimeRangeChange(timeScaleListener);
      } catch {
        /* ignore */
      }
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      ema9SeriesRef.current = null;
      ema20SeriesRef.current = null;
      ema50SeriesRef.current = null;
      ema200SeriesRef.current = null;
      rsiSeriesRef.current = null;
      bbUpperSeriesRef.current = null;
      bbMiddleSeriesRef.current = null;
      bbLowerSeriesRef.current = null;
      cprPivotSeriesRef.current = null;
      cprTcSeriesRef.current = null;
      cprBcSeriesRef.current = null;
      cprR1SeriesRef.current = null;
      cprR2SeriesRef.current = null;
      cprR3SeriesRef.current = null;
      cprS1SeriesRef.current = null;
      cprS2SeriesRef.current = null;
      cprS3SeriesRef.current = null;
    };
  }, [candlesData.length > 0, theme, height]);

  // Handle candles data updates without re-instantiating the entire chart
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || candlesData.length === 0) return;

    series.setData(candlesData);

    const firstTimestamp = candlesData[0]?.time;
    const isForcedRefresh = chartDataRefreshKey && chartDataRefreshKey > 0;
    if (firstTimestamp !== prevFirstTimestampRef.current || isForcedRefresh) {
      // It is a completely new symbol or time segment loading, or forced refresh, fit the content!
      chart.timeScale().fitContent();
      prevFirstTimestampRef.current = firstTimestamp;
      setIsPriceScaleAuto(true);
      
      const lastCandle = getLastCandle();
      if (lastCandle) {
        updateOHLC(lastCandle, isFullscreenMode, null);
      }
    }

    drawAllDrawings();
  }, [candlesData, chartDataRefreshKey]);

  // Indicators Rendering Effect
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || candlesData.length === 0) return;

    // Destory EMA series
    [ema9SeriesRef, ema20SeriesRef, ema50SeriesRef, ema200SeriesRef].forEach(ref => {
      if (ref.current) {
        try { chart.removeSeries(ref.current); } catch { /* ignore */ }
        ref.current = null;
      }
    });

    // Destroy BB series
    [bbUpperSeriesRef, bbMiddleSeriesRef, bbLowerSeriesRef].forEach(ref => {
      if (ref.current) {
        try { chart.removeSeries(ref.current); } catch { /* ignore */ }
        ref.current = null;
      }
    });

    // Destroy RSI series
    if (rsiSeriesRef.current) {
      try { chart.removeSeries(rsiSeriesRef.current); } catch { /* ignore */ }
      rsiSeriesRef.current = null;
    }

    // Destroy CPR series
    [
      cprPivotSeriesRef, cprTcSeriesRef, cprBcSeriesRef,
      cprR1SeriesRef, cprR2SeriesRef, cprR3SeriesRef,
      cprS1SeriesRef, cprS2SeriesRef, cprS3SeriesRef
    ].forEach(ref => {
      if (ref.current) {
        try { chart.removeSeries(ref.current); } catch { /* ignore */ }
        ref.current = null;
      }
    });

    const settings = indicatorSettings || {};

    const liveCandle = currentCandleRef?.current;
    const fullCandles = (liveCandle && candlesData.length > 0)
      ? (candlesData[candlesData.length - 1].time === liveCandle.time
          ? [...candlesData.slice(0, -1), liveCandle]
          : [...candlesData, liveCandle])
      : candlesData;

    // 1. Render EMA series
    const emaKeys = ['ema9', 'ema20', 'ema50', 'ema200'];
    const emaRefs = [ema9SeriesRef, ema20SeriesRef, ema50SeriesRef, ema200SeriesRef];
    emaKeys.forEach((emaKey, idx) => {
      const emaSet = settings[emaKey];
      const emaRef = emaRefs[idx];
      if (emaSet && emaSet.enabled) {
        const emaData = calculateEMA(fullCandles, emaSet.period);
        if (emaData.length > 0) {
          const emaSeries = chart.addSeries(LineSeries, {
            color: emaSet.color || '#2196F3',
            lineWidth: emaSet.width || 2,
            title: `EMA (${emaSet.period})`,
            lastValueVisible: false,
            priceLineVisible: false
          });
          emaSeries.setData(emaData);
          emaRef.current = emaSeries;
        }
      }
    });

    // 2. Render Bollinger Bands
    const bbSet = settings.bb;
    if (bbSet && bbSet.enabled) {
      const bbData = calculateBollingerBands(fullCandles, bbSet.period, bbSet.stdDev);
      if (bbData.length > 0) {
        const upperData = bbData.map(d => ({ time: d.time, value: d.upper }));
        const middleData = bbData.map(d => ({ time: d.time, value: d.middle }));
        const lowerData = bbData.map(d => ({ time: d.time, value: d.lower }));

        const upperSeries = chart.addSeries(LineSeries, {
          color: bbSet.upperColor || '#26a69a',
          lineWidth: bbSet.width || 1.5,
          title: `BB Upper`,
          lastValueVisible: false,
          priceLineVisible: false
        });
        upperSeries.setData(upperData);
        bbUpperSeriesRef.current = upperSeries;

        const middleSeries = chart.addSeries(LineSeries, {
          color: bbSet.middleColor || '#ffb74d',
          lineWidth: bbSet.width || 1.5,
          title: `BB Middle`,
          lastValueVisible: false,
          priceLineVisible: false
        });
        middleSeries.setData(middleData);
        bbMiddleSeriesRef.current = middleSeries;

        const lowerSeries = chart.addSeries(LineSeries, {
          color: bbSet.lowerColor || '#ef5350',
          lineWidth: bbSet.width || 1.5,
          title: `BB Lower`,
          lastValueVisible: false,
          priceLineVisible: false
        });
        lowerSeries.setData(lowerData);
        bbLowerSeriesRef.current = lowerSeries;
      }
    }

    // 3. Render RSI
    const rsiSet = settings.rsi;
    if (rsiSet && rsiSet.enabled) {
      const rsiData = calculateRSI(fullCandles, rsiSet.period);
      if (rsiData.length > 0) {
        const rsiSeries = chart.addSeries(LineSeries, {
          color: rsiSet.color || '#E91E63',
          lineWidth: rsiSet.width || 1.5,
          title: `RSI (${rsiSet.period})`,
          priceScaleId: 'rsi',
          lastValueVisible: false,
          priceLineVisible: false
        });
        rsiSeries.setData(rsiData);
        rsiSeriesRef.current = rsiSeries;

        rsiSeries.createPriceLine({
          price: rsiSet.overbought || 70,
          color: 'rgba(233, 30, 99, 0.4)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'OB',
        });

        rsiSeries.createPriceLine({
          price: rsiSet.oversold || 30,
          color: 'rgba(233, 30, 99, 0.4)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: 'OS',
        });

        chart.priceScale('rsi').applyOptions({
          position: 'left',
          visible: true,
          borderColor: chartBorderColor,
          scaleMargins: {
            top: 0.75,
            bottom: 0.05,
          },
        });
      }
    }

    // 4. Render CPR
    const cprSet = settings.cpr;
    if (cprSet && cprSet.enabled) {
      const {
        p: pData,
        tc: tcData,
        bc: bcData,
        r1: r1Data,
        r2: r2Data,
        r3: r3Data,
        s1: s1Data,
        s2: s2Data,
        s3: s3Data
      } = calculateCPR(fullCandles);
      const cprColor = cprSet.color || '#9C27B0';

      if (pData.length > 0) {
        const pivotSeries = chart.addSeries(LineSeries, {
          color: cprColor,
          lineWidth: 2,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        pivotSeries.setData(pData);
        cprPivotSeriesRef.current = pivotSeries;
      }
      if (tcData.length > 0) {
        const tcSeries = chart.addSeries(LineSeries, {
          color: cprColor,
          lineWidth: 1.2,
          lineStyle: LineStyle.Dashed,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        tcSeries.setData(tcData);
        cprTcSeriesRef.current = tcSeries;
      }
      if (bcData.length > 0) {
        const bcSeries = chart.addSeries(LineSeries, {
          color: cprColor,
          lineWidth: 1.2,
          lineStyle: LineStyle.Dashed,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        bcSeries.setData(bcData);
        cprBcSeriesRef.current = bcSeries;
      }
      if (r1Data && r1Data.length > 0) {
        const r1Series = chart.addSeries(LineSeries, {
          color: '#ef4444',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        r1Series.setData(r1Data);
        cprR1SeriesRef.current = r1Series;
      }
      if (r2Data && r2Data.length > 0) {
        const r2Series = chart.addSeries(LineSeries, {
          color: '#ef4444',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        r2Series.setData(r2Data);
        cprR2SeriesRef.current = r2Series;
      }
      if (r3Data && r3Data.length > 0) {
        const r3Series = chart.addSeries(LineSeries, {
          color: '#ef4444',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        r3Series.setData(r3Data);
        cprR3SeriesRef.current = r3Series;
      }
      if (s1Data && s1Data.length > 0) {
        const s1Series = chart.addSeries(LineSeries, {
          color: '#22c55e',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        s1Series.setData(s1Data);
        cprS1SeriesRef.current = s1Series;
      }
      if (s2Data && s2Data.length > 0) {
        const s2Series = chart.addSeries(LineSeries, {
          color: '#22c55e',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        s2Series.setData(s2Data);
        cprS2SeriesRef.current = s2Series;
      }
      if (s3Data && s3Data.length > 0) {
        const s3Series = chart.addSeries(LineSeries, {
          color: '#22c55e',
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          title: '',
          lastValueVisible: true,
          priceLineVisible: false
        });
        s3Series.setData(s3Data);
        cprS3SeriesRef.current = s3Series;
      }
    }
  }, [indicatorSettings, candlesData, theme]);

  const handleContainerMouseMove = (e) => {
    const activeCanvas = canvasRef.current;
    if (!activeCanvas) return;

    // If currently dragging, keep pointerEvents active and bypass hover checks
    if (dragRef.current) {
      activeCanvas.style.pointerEvents = 'auto';
      return;
    }

    const currentActiveTool = activeToolRef.current;

    // If a drawing tool is active, it must capture events to draw
    if (currentActiveTool !== 'crosshair' && currentActiveTool !== 'select') {
      activeCanvas.style.pointerEvents = 'auto';
      return;
    }

    const rect = activeCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const width = rect.width;
    const height = rect.height;

    // Let events pass through to time scale (bottom 30px) and price scale (right 60px)
    if (mouseX > width - 60 || mouseY > height - 30) {
      activeCanvas.style.pointerEvents = 'none';
      return;
    }

    const match = getDrawingAtPosition(mouseX, mouseY);
    if (match) {
      activeCanvas.style.pointerEvents = 'auto';
      if (match.handle === 'move') {
        activeCanvas.style.cursor = 'move';
      } else if (['entry', 'target', 'stop', 'topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'topSide', 'bottomSide', 'leftSide', 'rightSide'].includes(match.handle)) {
        if (['topLeft', 'bottomRight'].includes(match.handle)) {
          activeCanvas.style.cursor = 'nwse-resize';
        } else if (['topRight', 'bottomLeft'].includes(match.handle)) {
          activeCanvas.style.cursor = 'nesw-resize';
        } else if (['leftSide', 'rightSide'].includes(match.handle)) {
          activeCanvas.style.cursor = 'ew-resize';
        } else {
          activeCanvas.style.cursor = 'ns-resize';
        }
      }
    } else {
      activeCanvas.style.pointerEvents = 'none';
      if (currentActiveTool === 'crosshair') {
        activeCanvas.style.cursor = 'crosshair';
      } else {
        activeCanvas.style.cursor = 'default';
      }
    }
  };

  // Keyboard Shortcuts Hook
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeId = selectedDrawingIdRef.current;
      if (!activeId) return;

      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDeleteDrawingRef.current(activeId);
        setSelectedDrawingId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        handleDuplicateDrawing(activeId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCanvasContextMenu = (e) => {
    const currentActiveTool = activeToolRef.current;
    if (currentActiveTool !== 'select' && currentActiveTool !== 'crosshair') {
      return;
    }
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const match = getDrawingAtPosition(mouseX, mouseY);
    if (match) {
      setSelectedDrawingId(match.drawing.id);
      setContextMenuPos({ x: e.clientX, y: e.clientY });
      setContextMenuDrawingId(match.drawing.id);
    }
  };

  const handleCanvasDoubleClick = (e) => {
    const currentActiveTool = activeToolRef.current;
    if (currentActiveTool !== 'select' && currentActiveTool !== 'crosshair') {
      console.log('[handleCanvasDoubleClick] Drawing tool selected, suppressing settings modal.');
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const match = getDrawingAtPosition(mouseX, mouseY);
    if (match) {
      setSettingsModalDrawing(match.drawing);
      setSettingsModalOpen(true);
    }
  };

  const handleAutoClick = (e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const chart = chartRef.current;
    if (chart) {
      chart.priceScale('right').applyOptions({
        autoScale: true,
      });
      chart.timeScale().resetTimeScale();
      setIsPriceScaleAuto(true);
    }
  };

  return (
    <div
      style={{ position: 'relative', width: '100%', height: '100%' }}
      onMouseMove={handleContainerMouseMove}
    >
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: (activeTool === 'crosshair' || activeTool === 'select') ? 'none' : 'auto',
          cursor: activeTool === 'crosshair' ? 'crosshair' : (activeTool === 'select' ? 'default' : 'crosshair'),
          zIndex: 10,
        }}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseLeave}
        onContextMenu={handleCanvasContextMenu}
        onDoubleClick={handleCanvasDoubleClick}
      />

      {contextMenuPos && (
        <ContextMenu
          x={contextMenuPos.x}
          y={contextMenuPos.y}
          isDrawingLocked={
            drawings.find((d) => d.id === contextMenuDrawingId)?.isLocked || false
          }
          onClose={() => {
            setContextMenuPos(null);
            setContextMenuDrawingId(null);
          }}
          onDelete={() => {
            onDeleteDrawingRef.current(contextMenuDrawingId);
            setSelectedDrawingId(null);
          }}
          onDuplicate={() => handleDuplicateDrawing(contextMenuDrawingId)}
          onToggleLock={() => handleToggleLockDrawing(contextMenuDrawingId)}
          onBringToFront={() => handleBringToFront(contextMenuDrawingId)}
          onSendToBack={() => handleSendToBack(contextMenuDrawingId)}
          onOpenSettings={() => {
            const d = drawings.find((dw) => dw.id === contextMenuDrawingId);
            if (d) {
              setSettingsModalDrawing(d);
              setSettingsModalOpen(true);
            }
          }}
        />
      )}

      <DrawingSettingsModal
        isOpen={settingsModalOpen}
        onClose={() => {
          setSettingsModalOpen(false);
          setSettingsModalDrawing(null);
        }}
        drawing={settingsModalDrawing}
        onSave={onUpdateDrawing}
      />

      {candlesData.length > 0 && (
        <AutoScaleButton
          onClick={handleAutoClick}
          isPriceScaleAuto={isPriceScaleAuto}
          theme={theme}
          chartBorderColor={chartBorderColor}
        />
      )}
    </div>
  );
}
