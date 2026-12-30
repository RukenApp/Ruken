// CropBox uses object-fit: cover, then zooms around the centre and moves by percentages of the frame.
export const cropPhoto = crop.bind(null, 1);
export const cropBanner = crop.bind(null, 3);

async function crop(ratio: number, src: string, size: number, x: number, y: number): Promise<Blob> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const height = Math.min(image.naturalWidth / ratio, image.naturalHeight) / size;
  const width = height * ratio;
  const canvas = document.createElement("canvas");
  canvas.height = Math.min(ratio === 1 ? 1024 : 512, Math.ceil(height));
  canvas.width = canvas.height * ratio;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(
    image,
    (image.naturalWidth - width) / 2 - (x * width) / 100,
    (image.naturalHeight - height) / 2 - (y * height) / 100,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject()), "image/png"));
}
