"use client";
// Icon wrapper over IconPark (from brand/templates/icons.jsx). Components import
// icons from here, never from the library. Colours map to tokens in promptuary.css.
import { createContext, createElement, useContext, type ComponentType } from "react";
import {
  Check as PCheck, Close, Contrast as PContrast, Delete, Down, GoEnd, Keyboard as PKeyboard, Lock as PLock,
  Moon as PMoon, Pause as PPause, PlayOne, Plus as PPlus, Refresh, Right, SettingTwo, Sun as PSun, Timer as PTimer, ListCheckbox,
} from "@icon-park/react";

const SLOTS = ["#0a0b01", "#0a0b02", "#0a0b03", "#0a0b04"]; // outer stroke, outer fill, inner stroke, inner fill
const LARGE_ICON = 16;
type Theme = "two-tone" | "filled" | "multi-color" | "outline";
export const IconStyleContext = createContext<Theme>("two-tone"); // two-tone on light themes, filled on dark

export interface IconProps { size?: number; variant?: Theme; strokeWidth?: number; className?: string }
export type Icon = ComponentType<IconProps>;

function make(ParkIcon: unknown, name: string): Icon {
  function IconView({ size = 18, variant, strokeWidth = 4, className }: IconProps) {
    const small = useContext(IconStyleContext);
    const theme = variant ?? (size >= LARGE_ICON ? "multi-color" : small);
    return createElement(ParkIcon as ComponentType<Record<string, unknown>>, {
      theme, size, fill: SLOTS, strokeWidth,
      className: `ip ip-${theme}${className ? ` ${className}` : ""}`,
      "aria-hidden": true,
    });
  }
  IconView.displayName = name;
  return IconView;
}

export const Check = make(PCheck, "Check");
export const ChevronDown = make(Down, "ChevronDown");
export const ChevronRight = make(Right, "ChevronRight");
export const Contrast = make(PContrast, "Contrast");
export const Keyboard = make(PKeyboard, "Keyboard");
export const ListIcon = make(ListCheckbox, "ListIcon");
export const Lock = make(PLock, "Lock");
export const Moon = make(PMoon, "Moon");
export const Pause = make(PPause, "Pause");
export const Play = make(PlayOne, "Play");
export const Plus = make(PPlus, "Plus");
export const Reset = make(Refresh, "Reset");
export const Settings = make(SettingTwo, "Settings");
export const Skip = make(GoEnd, "Skip");
export const Sun = make(PSun, "Sun");
export const Timer = make(PTimer, "Timer");
export const Trash = make(Delete, "Trash");
export const X = make(Close, "X");
