`clr` manages all UI color theming. Given HSL parameters, it can generate complete CSS color schemes across multiple harmonies (mono, triad, tetrad, split-comp, square), producing palettes with 7 luminance levels per hue.

```
internal/clr/
├── colorschembuilder.go    — Core color scheme generation engine
│                             Supports 5 schemes: Monochrome, Triadic, Tetradic,
│                             SplitComplement, Square. Builds HSL-based palettes
│                             and renders them as CSS variable templates.
├── dynamiccolorconst.go    — Dynamic/runtime-generated color constants (scheme-aware)
├── staticcolorconst.go     — Static/hardcoded color constant definitions
└── thecolormodes.go        — Color mode types, structs, and configuration models
```