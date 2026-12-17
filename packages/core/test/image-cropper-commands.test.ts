// @vitest-environment jsdom
import { expect, test, vi } from "vitest"
import {
  imageCropper,
  type ImageCropperOptions,
} from "../src/components/image-cropper/image-cropper"

const initial = { x: 100, y: 60, width: 800, height: 480 }
const moved = { ...initial, y: 43 }

function make(options: ImageCropperOptions = {}) {
  const cropper = imageCropper({
    id: "editor",
    src: "photo.png",
    crop: initial,
    ...options,
  })
  cropper.api.internal.loaded({
    naturalWidth: 1000,
    naturalHeight: 600,
  } as HTMLImageElement)
  return cropper
}

test("a controlled flip uses the preceding move without publishing it", () => {
  const onCropChange = vi.fn()
  const onCropCommit = vi.fn()
  const { api } = make({ onCropChange, onCropCommit })
  expect(api.setCrop(moved)).toBe(true)
  expect(api.getCrop()).toMatchObject(initial)
  expect(api.flip()).toBe(true)
  for (const callback of [onCropChange, onCropCommit]) {
    expect(callback.mock.calls.map(([crop]) => crop)).toMatchObject([
      { ...moved, flipX: false },
      { ...moved, flipX: true },
    ])
  }
  expect(api.getCrop()).toMatchObject(initial)
})

test("a cancelled step leaves the preceding request available", () => {
  const onCropCommit = vi.fn()
  const { api } = make({
    onCropChange(crop, details) {
      if (crop.flipX) {
        details.cancel()
      }
    },
    onCropCommit,
  })
  expect(api.setCrop(moved)).toBe(true)
  expect(api.flip()).toBe(false)
  expect(api.setCrop(moved)).toBe(false)
  expect(api.setCrop(initial)).toBe(true)
  expect(onCropCommit.mock.calls.map(([crop]) => crop)).toMatchObject([
    moved,
    initial,
  ])
})

test("a new turn starts from the owner's crop", async () => {
  const onCropCommit = vi.fn()
  const { api } = make({ onCropCommit })
  api.setCrop(moved)
  await Promise.resolve()
  api.flip()
  expect(onCropCommit.mock.lastCall![0]).toMatchObject({
    ...initial,
    flipX: true,
  })
})

test("a synchronous owner correction wins before the next step", () => {
  const onCropCommit = vi.fn()
  const cropper = make({
    onCropCommit,
    onCropChange() {
      cropper.setOptions({
        id: "editor",
        src: "photo.png",
        crop: { ...initial, y: 32 },
        onCropCommit,
      })
    },
  })
  cropper.api.setCrop(moved)
  cropper.api.flip()
  expect(onCropCommit.mock.lastCall![0]).toMatchObject({ y: 32, flipX: true })
})

test("a render that declines the request resets the next step", () => {
  const onCropCommit = vi.fn()
  const cropper = make({ onCropCommit })
  cropper.api.setCrop(moved)
  cropper.setOptions({
    id: "editor",
    src: "photo.png",
    crop: initial,
    onCropCommit,
  })
  cropper.api.flip()
  expect(onCropCommit.mock.lastCall![0]).toMatchObject({ y: 60, flipX: true })
})

test("a cancelled first write leaves nothing for the next command", () => {
  const onCropCommit = vi.fn()
  const { api } = make({
    onCropCommit,
    onCropChange(crop, details) {
      if (!crop.flipX) {
        details.cancel()
      }
    },
  })
  expect(api.setCrop(moved)).toBe(false)
  expect(api.flip()).toBe(true)
  expect(onCropCommit).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ y: 60, flipX: true }),
    expect.anything()
  )
})

test("a step inside a commit builds on the requested crop", () => {
  const flips: boolean[] = []
  const cropper = make({
    onCropCommit(crop) {
      expect(crop.y).toBe(43)
      flips.push(!!crop.flipX)
      if (!crop.flipX) {
        cropper.api.flip()
      }
    },
  })
  cropper.api.setCrop(moved)
  expect(flips).toEqual([false, true])
})

test.each([false, true])(
  "a step inside a change wins (controlled: %s)",
  (controlled) => {
    const onCropCommit = vi.fn()
    const cropper = make({
      ...(controlled
        ? { crop: initial }
        : { crop: undefined, defaultCrop: initial }),
      onCropCommit,
      onCropChange(crop) {
        if (crop.y === 43) {
          cropper.api.setCrop({ ...crop, y: 32 })
        }
      },
    })
    cropper.api.setCrop(moved)
    cropper.api.flip()
    expect(onCropCommit.mock.calls.map(([crop]) => crop)).toMatchObject([
      { y: 32, flipX: false },
      { y: 32, flipX: true },
    ])
  }
)

test("requests do not carry over to another image", () => {
  const onCropCommit = vi.fn()
  const cropper = make({ onCropCommit })
  cropper.api.setCrop(moved)
  cropper.setOptions({
    id: "editor",
    src: "other.png",
    crop: initial,
    onCropCommit,
  })
  expect(cropper.api.flip()).toBe(false)
  cropper.api.internal.loaded({
    naturalWidth: 1000,
    naturalHeight: 600,
  } as HTMLImageElement)
  cropper.api.flip()
  expect(onCropCommit.mock.lastCall![0]).toMatchObject({ y: 60, flipX: true })
})
