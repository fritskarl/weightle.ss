---
title: Why a GLP v4 file still says GGUF v3
date: 2026-12-16
draft: false
author: Weightless
description: A file inspector and a model runtime can report different version numbers for the same vector. Both can be right.
---

Open a GLP v4 file in a GGUF inspector and the first version number you see is `3`. The inspector has read the file header. The `4` lives a little deeper, in a metadata field called `glp.spec_version`.

## Two questions, two numbers

GGUF defines how to store named tensors and key-value pairs. GLP defines what those tensors mean to the runtime. The two formats can evolve independently.

| Field | Example | What it tells you |
| --- | --- | --- |
| GGUF header version | `3` | How to read the bytes on disk |
| `glp.spec_version` | `4` | Which GLP rules the reader needs to understand |

You may also see `general.version`. A publisher can use that field to identify a particular build of a vector. Rebuilding a vector need not change either format version.

## Where the distinction matters

Consider a chart that shows the size of each tensor. A GGUF reader can draw that chart without knowing anything about GLP. A runtime has a harder job. It needs to know which tensors belong together and which operation the file specifies.

For example, GLP v4 introduced a distinction between the direction a runtime reads and the direction it writes. Both fit in the existing GGUF container. An older reader might list every tensor correctly and still lack the operation the file requires.

**A successful parse does not establish compatibility.** A runtime that cannot implement the declared version must reject the file.

## Checking an implementation

Check the file's `glp.spec_version` first. Then check the features the runtime supports for that model. The shared reader and the engine that uses it can have different limits.

The [GLP specification](/spec/) includes the version history and a compatibility matrix. For the binary layout, see the [GGUF file structure](https://github.com/ggml-org/ggml/blob/master/docs/gguf.md#file-structure).
