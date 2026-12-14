// SPDX-License-Identifier: AGPL-3.0-or-later
// Los archivos se comprueban con lectores independientes (zipfile y Pillow de Python)
// cuando hay Python disponible; si no, solo se revisa la estructura.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { codificarGif } from './gif';
import { crc32, crearZip } from './zip';

function python(codigo: string, ...args: string[]): string | null {
	try {
		return execFileSync('python3', ['-I', '-c', codigo, ...args], { encoding: 'utf8' }).trim();
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
		throw e;
	}
}

describe('zip', () => {
	it('calcula el CRC-32 estándar', () => {
		expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
	});
	it('crea un ZIP que lee un lector independiente', () => {
		const zip = crearZip([
			{ nombre: 'caminar/E/00.png', datos: new Uint8Array([1, 2, 3]) },
			{ nombre: 'dragón.json', datos: new TextEncoder().encode('{"a":1}') }
		]);
		expect(new DataView(zip.buffer).getUint32(0, true)).toBe(0x04034b50);
		const ruta = join(mkdtempSync(join(tmpdir(), 'kinetra-')), 'x.zip');
		writeFileSync(ruta, zip);
		const salida = python(
			'import sys,zipfile,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({n:list(z.read(n)) for n in z.namelist()}))',
			ruta
		);
		if (salida) expect(JSON.parse(salida)).toEqual({ 'caminar/E/00.png': [1, 2, 3], 'dragón.json': [...new TextEncoder().encode('{"a":1}')] });
	});
});

describe('gif', () => {
	/** Cuadro con un cuadrado de color que se mueve sobre fondo transparente y un degradado. */
	function cuadro(ancho: number, alto: number, i: number) {
		const d = new Uint8ClampedArray(ancho * alto * 4);
		for (let y = 0; y < alto; y++)
			for (let x = 0; x < ancho; x++) {
				const p = (y * ancho + x) * 4;
				if (y > alto / 2) {
					d.set([(x * 7 + i * 13) % 256, (y * 5) % 256, (x * y) % 256, 255], p);
				} else if (x >= i * 4 && x < i * 4 + 10 && y < 10) d.set([255, 40, 90, 255], p);
			}
		return d;
	}
	it('crea un GIF animado y transparente que Pillow decodifica', () => {
		const ancho = 64;
		const alto = 48;
		const cuadros = [0, 1, 2, 3].map((i) => cuadro(ancho, alto, i));
		const gif = codificarGif(cuadros, ancho, alto, 8);
		expect(String.fromCharCode(...gif.slice(0, 6))).toBe('GIF89a');
		expect(gif[gif.length - 1]).toBe(0x3b);
		const ruta = join(mkdtempSync(join(tmpdir(), 'kinetra-')), 'x.gif');
		writeFileSync(ruta, gif);
		const salida = python(
			`import sys,json
from PIL import Image
im=Image.open(sys.argv[1]);r=[]
for k in range(im.n_frames):
  im.seek(k);c=im.convert('RGBA');r.append([c.getpixel((k*4+2,2)),c.getpixel((60,2)),c.getpixel((5,40))])
print(json.dumps({'n':im.n_frames,'loop':im.info.get('loop'),'dur':im.info.get('duration'),'px':r}))`,
			ruta
		);
		if (!salida) return;
		const r = JSON.parse(salida);
		expect(r.n).toBe(4);
		expect(r.loop).toBe(0);
		expect(r.dur).toBe(80);
		for (const [k, [cuadrado, vacio, degradado]] of r.px.entries()) {
			expect(cuadrado[3]).toBe(255);
			expect(Math.abs(cuadrado[0] - 255) + Math.abs(cuadrado[1] - 40) + Math.abs(cuadrado[2] - 90)).toBeLessThan(30);
			expect(vacio[3]).toBe(0);
			const esperado = [(5 * 7 + k * 13) % 256, 200 % 256, 200 % 256];
			expect(Math.abs(degradado[0] - esperado[0]) + Math.abs(degradado[1] - esperado[1]) + Math.abs(degradado[2] - esperado[2])).toBeLessThan(60);
		}
	});
	it('aguanta imágenes grandes que llenan la tabla LZW', () => {
		const ancho = 300;
		const alto = 300;
		const d = new Uint8ClampedArray(ancho * alto * 4);
		let s = 7;
		for (let i = 0; i < d.length; i += 4) {
			s = (s * 1103515245 + 12345) & 0x7fffffff;
			d.set([s & 255, (s >> 8) & 255, (s >> 16) & 255, 255], i);
		}
		const ruta = join(mkdtempSync(join(tmpdir(), 'kinetra-')), 'r.gif');
		writeFileSync(ruta, codificarGif([d], ancho, alto, 10, false));
		const salida = python('import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]);im.load();print(im.size)', ruta);
		if (salida) expect(salida).toBe('(300, 300)');
	});
});
