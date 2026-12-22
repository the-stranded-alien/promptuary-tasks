"use client";
// Icon wrapper over IconPark (from brand/templates/icons.jsx). Components import
// icons from here, never from the library. Colours map to tokens in promptuary.css.
import { createContext, createElement, useContext, type ComponentType } from "react";
import {
  Check as PCheck, Close, Computer, Contrast as PContrast, Delete, Down, Download as PDownload, DownloadComputer, GoEnd, HardDisk, Help as PHelp, History, Info as PInfo, Lock as PLock,
  Moon as PMoon, Pause as PPause, Platte, PlayOne, Plus as PPlus, Refresh, Right, Search as PSearch, SettingTwo, Shield as PShield, Sun as PSun, Timer as PTimer, ListCheckbox, Upload as PUpload,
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

export const App = make(DownloadComputer, "App");
export const Appearance = make(Platte, "Appearance");
export const Check = make(PCheck, "Check");
export const ChevronDown = make(Down, "ChevronDown");
export const ChevronRight = make(Right, "ChevronRight");
export const Contrast = make(PContrast, "Contrast");
export const Download = make(PDownload, "Download");
export const Help = make(PHelp, "Help");
export const Info = make(PInfo, "Info");
export const ListIcon = make(ListCheckbox, "ListIcon");
export const Lock = make(PLock, "Lock");
export const Moon = make(PMoon, "Moon");
export const Pause = make(PPause, "Pause");
export const Play = make(PlayOne, "Play");
export const Plus = make(PPlus, "Plus");
export const Reset = make(Refresh, "Reset");
export const Search = make(PSearch, "Search");
export const Settings = make(SettingTwo, "Settings");
export const Shield = make(PShield, "Shield");
export const Skip = make(GoEnd, "Skip");
export const Storage = make(HardDisk, "Storage");
export const Sun = make(PSun, "Sun");
export const SystemTheme = make(Computer, "SystemTheme");
export const Timer = make(PTimer, "Timer");
export const Trash = make(Delete, "Trash");
export const Upload = make(PUpload, "Upload");
export const Versions = make(History, "Versions");
export const X = make(Close, "X");
