`gen` is a self-contained utility package with no upstream imports. It provides low-level helpers for working with Greek and Latin text: character case mapping, rune/string manipulation, set/slice operations, and text generation primitives used across the codebase.

```
internal/base/gen/
├── getcaser.go             — Case-handling/mapping utilities for Greek/Latin text
├── greekandlatin.go        — Greek/Latin character handling, ranges, and utilities
├── setsandslices.go        — Set and slice utility operations (add, remove, contains, etc.)
├── stringandrune.go        — String and rune-level operations (conversion, iteration, parsing)
├── text.go                 — General text/string generation and manipulation helpers
├── z_gen_test.go           — Tests for the gen package

```