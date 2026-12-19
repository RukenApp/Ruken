// CropBox uses object-fit: cover, then zooms around the centre and moves by percentages of the frame.
export async function cropPhoto(src: string, size: number, x: number, y: number): Promise<Blob> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const side = Math.min(image.naturalWidth, image.naturalHeight) / size;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(1024, Math.ceil(side));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(image, (image.naturalWidth - side) / 2 - x * side / 100,
    (image.naturalHeight - side) / 2 - y * side / 100, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(), "image/png"));
}
