import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Shared accessible, portal-rendered scrollable dropdown selector.
 * Constrains visible options to max-h-60 (240px, ~5–7 items) with smooth internal scrolling
 * and never gets clipped by overflow-x-auto / overflow-hidden containers.
 */
export default function ScrollableSelect({
  value,
  onChange,
  options = [],
  className = '',
  menuClassName = '',
  placeholder = 'Select...',
  disabled = false,
  'aria-label': ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      (options || []).map((opt) =>
        typeof opt === 'object' && opt !== null
          ? {
              value: String(opt.value),
              label: opt.label ?? String(opt.value),
              disabled: Boolean(opt.disabled),
            }
          : { value: String(opt), label: String(opt), disabled: false }
      ),
    [options]
  );

  const selectedOption = normalizedOptions.find((o) => o.value === String(value ?? ''));

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const maxMenuH = 240;
    const spaceBelow = viewportH - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
    const menuWidth = Math.max(rect.width, 160);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportW - menuWidth - 8));

    setMenuStyle({
      position: 'fixed',
      left: `${left}px`,
      width: `${menuWidth}px`,
      zIndex: 99999,
      ...(openUpward
        ? { bottom: `${viewportH - rect.top + 4}px`, maxHeight: `${Math.min(maxMenuH, spaceAbove)}px` }
        : { top: `${rect.bottom + 4}px`, maxHeight: `${Math.min(maxMenuH, Math.max(140, spaceBelow))}px` }),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const selIdx = normalizedOptions.findIndex((o) => o.value === String(value ?? ''));
    setHighlightedIndex(selIdx >= 0 ? selIdx : 0);

    const handleOutsideClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleReposition = () => updateMenuPosition();

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, normalizedOptions, value, updateMenuPosition]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    setOpen(false);
    if (typeof onChange === 'function') {
      onChange({ target: { value: opt.value } });
    }
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        let next = prev + 1;
        while (next < normalizedOptions.length && normalizedOptions[next].disabled) next++;
        return next < normalizedOptions.length ? next : prev;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        let next = prev - 1;
        while (next >= 0 && normalizedOptions[next].disabled) next--;
        return next >= 0 ? next : prev;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const opt = normalizedOptions[highlightedIndex];
      if (opt && !opt.disabled) handleSelect(opt);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((p) => !p)}
        onKeyDown={handleKeyDown}
        className={`inline-flex items-center justify-between gap-2 text-left transition ${className} ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform ${
            open ? 'rotate-180 text-brand-navy' : ''
          }`}
        />
      </button>

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <ul
            ref={menuRef}
            role="listbox"
            style={menuStyle}
            className={`shalaone-dropdown-menu max-h-60 overflow-y-auto overscroll-contain bg-white rounded-xl border border-slate-200 shadow-xl py-1 text-xs ${menuClassName}`}
          >
            {normalizedOptions.map((opt, idx) => {
              const isSelected = opt.value === String(value ?? '');
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled}
                  onMouseEnter={() => !opt.disabled && setHighlightedIndex(idx)}
                  onClick={() => handleSelect(opt)}
                  className={`px-3 py-2 flex items-center justify-between gap-2 transition-colors select-none ${
                    opt.disabled
                      ? 'text-slate-400 cursor-not-allowed bg-slate-50/60'
                      : isSelected
                        ? 'bg-brand-primary-light text-brand-navy font-bold cursor-pointer'
                        : isHighlighted
                          ? 'bg-slate-100 text-slate-900 cursor-pointer'
                          : 'text-slate-700 hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-brand-gold flex-shrink-0" />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </>
  );
}
