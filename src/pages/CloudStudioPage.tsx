import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  ImagePlus,
  Move,
  Pencil,
  RotateCw,
  ShoppingBag,
  Trash2,
  Undo2,
} from 'lucide-react';
import { BAND_PROFILE } from '../data/bandData';
import { buildSovranlyIpUrl } from '../services/sharronService';
import type { BrushStroke, CanvasElement, CloudAsset, PageId } from '../types';
import { ProGateCard } from '../components/Modals';

interface CloudStudioPageProps {
  proUnlocked: boolean;
  cloudAssets: CloudAsset[];
  setCloudAssets: React.Dispatch<React.SetStateAction<CloudAsset[]>>;
  onPublishDesignToShop: (title: string, dataUrl: string, mode: 'tshirt' | 'logo') => void;
  navigate: (page: PageId) => void;
  showToast: (msg: string) => void;
}

const INK_SWATCHES = ['#C22D4A', '#F4F4F5', '#8C1D35', '#38BDF8', '#F59E0B', '#18181B'];
const SHIRT_COLORS = [
  { label: 'Washed Black', hex: '#1B1B20' },
  { label: 'Chalk White', hex: '#E4E4E7' },
  { label: 'Forest', hex: '#14291E' },
  { label: 'Oxblood', hex: '#3B111C' },
];
const STICKERS = ['⚡', '💿', '🎸', '★', '📼', '🔥', '☽'];

export function CloudStudioPage({
  proUnlocked,
  cloudAssets,
  setCloudAssets,
  onPublishDesignToShop,
  navigate,
  showToast,
}: CloudStudioPageProps) {
  const [activeTab, setActiveTab] = useState<'canvas' | 'vault'>('canvas');
  const [assetFilter, setAssetFilter] = useState<'All' | 'Logo' | 'T-Shirt Design' | 'Press Photo'>(
    'All',
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<'tshirt' | 'logo'>('tshirt');
  const [shirtColor, setShirtColor] = useState('#1B1B20');
  const [tool, setTool] = useState<'select' | 'draw'>('select');
  const [brushColor, setBrushColor] = useState('#C22D4A');
  const [brushSize, setBrushSize] = useState(6);
  const [elements, setElements] = useState<CanvasElement[]>([
    {
      id: 'el-1',
      type: 'text',
      text: 'VELVET STATIC',
      x: 300,
      y: 238,
      size: 40,
      color: '#C22D4A',
      rotation: 0,
    },
    {
      id: 'el-2',
      type: 'sticker',
      symbol: '⚡',
      x: 300,
      y: 310,
      size: 68,
      color: '#FF3B5C',
      rotation: 0,
    },
    {
      id: 'el-3',
      type: 'text',
      text: 'PORTLAND · 2026',
      x: 300,
      y: 378,
      size: 20,
      color: '#F4F4F5',
      rotation: 0,
    },
  ]);
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('el-1');
  const [textInput, setTextInput] = useState('');
  const [designTitle, setDesignTitle] = useState('Analog_Tour_Tee_v1');

  const dragRef = useRef<{
    active: boolean;
    kind: 'draw' | 'move' | null;
    id?: string;
    offsetX: number;
    offsetY: number;
  }>({ active: false, kind: null, offsetX: 0, offsetY: 0 });

  const renderCanvas = (showSelectionGuides: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 600;
    const H = 600;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0F0F13';
    ctx.fillRect(0, 0, W, H);

    if (mode === 'tshirt') {
      ctx.save();
      ctx.fillStyle = shirtColor;
      ctx.strokeStyle = '#3F3F46';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(192, 78);
      ctx.lineTo(250, 78);
      ctx.quadraticCurveTo(300, 118, 350, 78);
      ctx.lineTo(408, 78);
      ctx.lineTo(542, 174);
      ctx.lineTo(492, 266);
      ctx.lineTo(436, 224);
      ctx.lineTo(436, 536);
      ctx.lineTo(164, 536);
      ctx.lineTo(164, 224);
      ctx.lineTo(108, 266);
      ctx.lineTo(58, 174);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (showSelectionGuides) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(212, 255, 0, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(184, 162, 232, 286);
      }
      ctx.restore();
    } else if (showSelectionGuides) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(212, 255, 0, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(300, 300, 220, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i += 1) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    });

    elements.forEach((el) => {
      ctx.save();
      ctx.translate(el.x, el.y);
      ctx.rotate((el.rotation * Math.PI) / 180);

      if (el.type === 'text' && el.text) {
        ctx.font = `800 ${el.size}px "Bricolage Grotesque", sans-serif`;
        ctx.fillStyle = el.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.text, 0, 0);
      } else if (el.type === 'sticker' && el.symbol) {
        ctx.font = `${el.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.symbol, 0, 0);
      } else if (el.type === 'image' && el.imgObj) {
        const w = el.size * 2.4;
        const h = (el.imgObj.height / el.imgObj.width) * w;
        ctx.drawImage(el.imgObj, -w / 2, -h / 2, w, h);
      }

      if (showSelectionGuides && el.id === selectedId && tool === 'select') {
        ctx.strokeStyle = '#C22D4A';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(-96, -38, 192, 76);
      }
      ctx.restore();
    });
  };

  useEffect(() => {
    if (activeTab !== 'canvas' || !proUnlocked) return;
    renderCanvas(true);
  });

  if (!proUnlocked) {
    return (
      <ProGateCard
        title="Cloud Storage & Design Canvas"
        description="Design logos, t-shirt graphics, and tour merch right in your browser, save them to 50 GB of band cloud storage, and publish designs directly to your Mini Shop."
        navigate={navigate}
      />
    );
  }

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (600 / rect.width),
      y: (e.clientY - rect.top) * (600 / rect.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPoint(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'draw') {
      dragRef.current = { active: true, kind: 'draw', offsetX: 0, offsetY: 0 };
      setStrokes((prev) => [...prev, { color: brushColor, size: brushSize, points: [pt] }]);
      return;
    }

    const hit = [...elements]
      .reverse()
      .find((el) => Math.abs(el.x - pt.x) < 100 && Math.abs(el.y - pt.y) < 46);

    if (hit) {
      setSelectedId(hit.id);
      dragRef.current = {
        active: true,
        kind: 'move',
        id: hit.id,
        offsetX: pt.x - hit.x,
        offsetY: pt.y - hit.y,
      };
    } else {
      setSelectedId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = getPoint(e);

    if (dragRef.current.kind === 'draw') {
      setStrokes((prev) => {
        if (!prev.length) return prev;
        const copy = [...prev];
        const last = copy[copy.length - 1];
        copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
        return copy;
      });
    } else if (dragRef.current.kind === 'move' && dragRef.current.id) {
      const { id, offsetX, offsetY } = dragRef.current;
      setElements((prev) =>
        prev.map((el) => (el.id === id ? { ...el, x: pt.x - offsetX, y: pt.y - offsetY } : el)),
      );
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const addTextLayer = () => {
    if (!textInput.trim()) return;
    const id = `el-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      {
        id,
        type: 'text',
        text: textInput.trim().toUpperCase(),
        x: 300,
        y: 295,
        size: 32,
        color: brushColor,
        rotation: 0,
      },
    ]);
    setSelectedId(id);
    setTextInput('');
    setTool('select');
  };

  const addSticker = (symbol: string) => {
    const id = `el-${Date.now()}`;
    setElements((prev) => [
      ...prev,
      { id, type: 'sticker', symbol, x: 300, y: 300, size: 68, color: '#FFFFFF', rotation: 0 },
    ]);
    setSelectedId(id);
    setTool('select');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const id = `el-${Date.now()}`;
        setElements((prev) => [
          ...prev,
          { id, type: 'image', imgObj: img, x: 300, y: 295, size: 68, color: '#FFFFFF', rotation: 0 },
        ]);
        setSelectedId(id);
        setTool('select');
        showToast('Artwork added to canvas');
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateSelected = (patch: Partial<CanvasElement>) => {
    if (!selectedId) return;
    setElements((prev) => prev.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setElements((prev) => prev.filter((el) => el.id !== selectedId));
    setSelectedId(null);
  };

  const captureCleanPng = (): string | null => {
    if (!canvasRef.current) return null;
    renderCanvas(false);
    const dataUrl = canvasRef.current.toDataURL('image/png');
    renderCanvas(true);
    return dataUrl;
  };

  const handleSaveToCloud = (publishToShop: boolean) => {
    const dataUrl = captureCleanPng();
    if (!dataUrl) return;
    const cleanName = `${(designTitle.trim() || 'Band_Design').replace(/\s+/g, '_')}.png`;
    const newAsset: CloudAsset = {
      id: `ast-${Date.now()}`,
      name: cleanName,
      type: mode === 'tshirt' ? 'T-Shirt Design' : 'Logo',
      sizeMB: 2.4,
      createdAt: 'Just now',
      preview: dataUrl,
      bgColor: '#0F0F13',
      label: mode === 'tshirt' ? 'T-Shirt Design' : 'Band Logo',
    };
    setCloudAssets((prev) => [newAsset, ...prev]);
    if (publishToShop) {
      onPublishDesignToShop((designTitle.trim() || 'Custom Band Merch').replace(/_/g, ' '), dataUrl, mode);
      showToast('Saved to Cloud and listed in Mini Shop');
    } else {
      showToast(`Saved ${cleanName} to Cloud Storage`);
    }
  };

  const handleExportPng = () => {
    const dataUrl = captureCleanPng();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.download = `${(designTitle.trim() || 'bandlinkz_design').replace(/\s+/g, '_')}.png`;
    a.href = dataUrl;
    a.click();
    showToast('PNG artwork exported');
  };

  const handleDeleteAsset = (id: string) => {
    setCloudAssets((prev) => prev.filter((a) => a.id !== id));
    showToast('Asset removed from Cloud Storage');
  };

  const selectedEl = elements.find((el) => el.id === selectedId) ?? null;
  const totalUsedMB = cloudAssets.reduce((sum, a) => sum + a.sizeMB, 0);
  const filteredAssets = cloudAssets.filter((a) =>
    assetFilter === 'All' ? true : a.type === assetFilter,
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-bz-accent">50 GB Band Vault & Merch Designer</p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-bz-text">
            Cloud Storage & Canvas
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border self-start">
          <button
            type="button"
            onClick={() => setActiveTab('canvas')}
            className={`min-h-[38px] px-4 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'canvas' ? 'bg-bz-accent text-bz-accent-fg' : 'text-bz-muted hover:text-bz-text'
            }`}
          >
            Design Canvas
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vault')}
            className={`min-h-[38px] px-4 bz-ctrl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'vault' ? 'bg-bz-accent text-bz-accent-fg' : 'text-bz-muted hover:text-bz-text'
            }`}
          >
            Cloud Vault ({cloudAssets.length})
          </button>
        </div>
      </div>

      {activeTab === 'canvas' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive HTML5 Canvas */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border">
                <button
                  type="button"
                  onClick={() => setMode('tshirt')}
                  className={`min-h-[36px] px-3.5 bz-ctrl text-xs font-semibold transition-colors ${
                    mode === 'tshirt' ? 'bg-bz-inverted-bg text-bz-inverted-fg' : 'text-bz-muted hover:text-bz-text'
                  }`}
                >
                  T-Shirt Mockup
                </button>
                <button
                  type="button"
                  onClick={() => setMode('logo')}
                  className={`min-h-[36px] px-3.5 bz-ctrl text-xs font-semibold transition-colors ${
                    mode === 'logo' ? 'bg-bz-inverted-bg text-bz-inverted-fg' : 'text-bz-muted hover:text-bz-text'
                  }`}
                >
                  Logo / Crest
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTool('select')}
                  className={`min-h-[38px] px-3 bz-ctrl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                    tool === 'select'
                      ? 'bg-bz-accent text-bz-accent-fg border-bz-accent'
                      : 'bg-bz-surface border-bz-border text-bz-text-sec'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>Move</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('draw')}
                  className={`min-h-[38px] px-3 bz-ctrl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                    tool === 'draw'
                      ? 'bg-bz-accent text-bz-accent-fg border-bz-accent'
                      : 'bg-bz-surface border-bz-border text-bz-text-sec'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Draw</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  disabled={!strokes.length}
                  className="min-h-[38px] px-3 bz-ctrl bg-bz-surface border border-bz-border text-bz-text-sec hover:text-bz-text text-xs inline-flex items-center gap-1 disabled:opacity-40 transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
              </div>
            </div>

            <div className="bz-card overflow-hidden border border-bz-border bg-[#0F0F13]">
              <canvas
                ref={canvasRef}
                width={600}
                height={600}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full aspect-square touch-none cursor-crosshair block"
              />
            </div>

            {selectedEl && tool === 'select' && (
              <div className="p-3.5 bz-sub bg-bz-surface border border-bz-accent/50 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-mono text-bz-accent truncate">
                  Layer: {selectedEl.text ?? selectedEl.symbol ?? 'Uploaded Image'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSelected({ size: Math.max(14, selectedEl.size - 6) })}
                    className="min-w-[38px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-bold text-bz-text"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelected({ size: Math.min(140, selectedEl.size + 6) })}
                    className="min-w-[38px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-xs font-bold text-bz-text"
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSelected({ rotation: (selectedEl.rotation + 15) % 360 })}
                    aria-label="Rotate selected layer"
                    className="min-w-[38px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text-sec flex items-center justify-center"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    aria-label="Delete selected layer"
                    className="min-w-[38px] min-h-[36px] bz-ctrl bg-bz-btn hover:bg-red-500/20 text-bz-danger flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Layer Controls, Palette & Cloud Publishing */}
          <div className="lg:col-span-5 space-y-4">
            <section className="p-5 bz-card bg-bz-surface border border-bz-border space-y-4">
              <h2 className="font-display text-base font-bold text-bz-text">Add Elements</h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addTextLayer();
                  }}
                  placeholder="Band name or tour date..."
                  className="flex-1 min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border text-sm text-bz-text focus:border-bz-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addTextLayer}
                  className="min-h-[44px] px-4 bz-ctrl bg-bz-accent hover:bg-bz-accent-hover text-bz-accent-fg font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
                >
                  Add Text
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs text-bz-muted">Ink & Brush Color</p>
                <div className="flex flex-wrap items-center gap-2">
                  {INK_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Select color ${hex}`}
                      onClick={() => {
                        setBrushColor(hex);
                        if (selectedEl?.type === 'text') updateSelected({ color: hex });
                      }}
                      style={{ backgroundColor: hex }}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        brushColor === hex ? 'border-white scale-110' : 'border-bz-border-strong'
                      }`}
                    />
                  ))}
                  {tool === 'draw' && (
                    <input
                      type="range"
                      min={2}
                      max={18}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      aria-label="Brush thickness"
                      className="w-24 accent-bz-accent ml-auto"
                    />
                  )}
                </div>
              </div>

              {mode === 'tshirt' && (
                <div className="space-y-2">
                  <p className="text-xs text-bz-muted">Garment Base Color</p>
                  <div className="grid grid-cols-2 gap-2">
                    {SHIRT_COLORS.map((garment) => (
                      <button
                        key={garment.hex}
                        type="button"
                        onClick={() => setShirtColor(garment.hex)}
                        className={`min-h-[38px] px-3 bz-ctrl border text-xs font-medium flex items-center gap-2 transition-colors ${
                          shirtColor === garment.hex
                            ? 'border-bz-accent bg-bz-btn text-bz-text'
                            : 'border-bz-border bg-bz-input text-bz-muted hover:text-bz-text'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-zinc-600 shrink-0"
                          style={{ backgroundColor: garment.hex }}
                        />
                        <span className="truncate">{garment.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs text-bz-muted">Stamps & Custom Image Upload</p>
                <div className="flex flex-wrap gap-1.5">
                  {STICKERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => addSticker(st)}
                      className="min-w-[42px] min-h-[40px] bz-ctrl bg-bz-input border border-bz-border hover:border-bz-accent text-base transition-colors"
                    >
                      {st}
                    </button>
                  ))}
                  <label className="min-h-[40px] px-3.5 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4 text-bz-accent" />
                    <span>Upload Art</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* Save / Export / Publish */}
            <section className="p-5 bz-card bg-bz-surface border border-bz-border space-y-3">
              <label htmlFor="design-filename" className="text-xs text-bz-muted block">
                Asset File Name
              </label>
              <input
                id="design-filename"
                type="text"
                value={designTitle}
                onChange={(e) => setDesignTitle(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bz-ctrl bg-bz-input border border-bz-border font-mono text-xs text-bz-text focus:border-bz-accent focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSaveToCloud(false)}
                  className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Cloud className="w-4 h-4 text-bz-accent" />
                  <span>Save to Cloud</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="min-h-[44px] px-4 bz-ctrl bg-bz-btn hover:bg-bz-btn-hover border border-bz-border-strong text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Export PNG</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleSaveToCloud(true)}
                className="w-full min-h-[48px] px-4 bz-ctrl bg-[#00D632] hover:bg-[#00e838] text-zinc-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Save & Publish Merch to Mini Shop</span>
              </button>
              <a
                href={buildSovranlyIpUrl({
                  band: BAND_PROFILE.name,
                  assetType: mode === 'tshirt' ? 'merch-tshirt-art' : 'band-logo',
                  title: designTitle.trim() || 'Band Merch Design',
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 bz-ctrl bg-bz-input hover:bg-bz-btn border border-bz-border text-bz-text-sec hover:text-bz-text text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Protect Artwork IP on sovranlyIP.com</span>
                <ExternalLink className="w-3.5 h-3.5 text-bz-accent" />
              </a>
            </section>
          </div>
        </div>
      ) : (
        /* CLOUD STORAGE VAULT */
        <div className="space-y-6">
          <div className="p-5 bz-card bg-bz-surface border border-bz-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-bz-text">Cloud Vault Capacity</span>
              <span className="font-mono text-xs text-bz-accent tabular-nums">
                {totalUsedMB.toFixed(1)} MB / 50,000 MB used
              </span>
            </div>
            <div className="h-2 bg-bz-input rounded-full overflow-hidden">
              <div
                className="h-full bg-bz-accent rounded-full"
                style={{ width: `${Math.max(2, Math.min((totalUsedMB / 500) * 100, 100))}%` }}
              />
            </div>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bz-ctrl bg-bz-surface border border-bz-border">
            {(['All', 'T-Shirt Design', 'Logo', 'Press Photo'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setAssetFilter(tab)}
                className={`min-h-[36px] px-3.5 bz-ctrl text-xs font-semibold transition-colors ${
                  assetFilter === tab ? 'bg-bz-inverted-bg text-bz-inverted-fg' : 'text-bz-muted hover:text-bz-text'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAssets.map((asset) => (
              <div
                key={asset.id}
                className="p-4 bz-sub bg-bz-surface border border-bz-border flex items-center gap-4"
              >
                {asset.preview ? (
                  <img
                    src={asset.preview}
                    alt={asset.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 bz-ctrl object-cover border border-bz-border-strong shrink-0"
                  />
                ) : (
                  <div
                    style={{ backgroundColor: asset.bgColor }}
                    className="w-16 h-16 bz-ctrl border border-bz-border-strong flex items-center justify-center p-2 text-center font-mono text-[10px] text-bz-accent shrink-0"
                  >
                    {asset.label}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-xs font-semibold text-bz-text truncate">{asset.name}</p>
                  <p className="text-xs text-bz-muted mt-1">
                    {asset.type} · {asset.sizeMB.toFixed(1)} MB · {asset.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {asset.preview && (
                    <a
                      href={asset.preview}
                      download={asset.name}
                      aria-label={`Download ${asset.name}`}
                      className="min-w-[38px] min-h-[38px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-text-sec flex items-center justify-center transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteAsset(asset.id)}
                    aria-label={`Delete ${asset.name}`}
                    className="min-w-[38px] min-h-[38px] bz-ctrl bg-bz-btn hover:bg-bz-btn-hover text-bz-muted hover:text-bz-danger flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
