"""File d'attente SDXL : traite les *.json du dossier (ordre alphabétique) tant que le fichier STOP n'existe pas."""
import sys, json, os, time, glob
import torch
from PIL import Image
from diffusers import StableDiffusionXLPipeline, StableDiffusionXLImg2ImgPipeline, DPMSolverMultistepScheduler
from transformers.utils import logging as L; L.set_verbosity_error()
from diffusers.utils import logging as L2; L2.set_verbosity_error()
NEG = "photo, photorealistic, blurry, low quality, text, watermark, signature, logo, ui, frame, border, deformed, cropped"
model, qdir = sys.argv[1:3]; torch.set_num_threads(int(os.environ.get('GTHREADS', '4')))
pipe = StableDiffusionXLPipeline.from_pretrained(model, torch_dtype=torch.bfloat16, use_safetensors=True, low_cpu_mem_usage=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True, algorithm_type='dpmsolver++')
pipe.unet.to(memory_format=torch.channels_last); pipe.vae.to(memory_format=torch.channels_last)
i2i = StableDiffusionXLImg2ImgPipeline(**pipe.components)
for p in (pipe, i2i): p.set_progress_bar_config(disable=True)
print('service pret', flush=True)
while not os.path.exists(qdir + '/STOP'):
    job = None
    for f in sorted(glob.glob(qdir + '/*.json')):
        try: job = next((j for j in json.load(open(f)) if not os.path.exists(j['out'])), None)
        except ValueError: continue
        if job: break
    if not job: time.sleep(3); continue
    j = job; t = time.time()
    kw = dict(prompt=j['prompt'], negative_prompt=j.get('neg', NEG), num_inference_steps=j.get('steps', 22), guidance_scale=j.get('cfg', 6.5), generator=torch.Generator('cpu').manual_seed(j.get('seed', 7)))
    try:
        with torch.inference_mode():
            if j.get('init'):
                im = Image.open(j['init']).convert('RGBA'); bg = Image.new('RGBA', im.size, j.get('bg', '#8a8a92')); bg.alpha_composite(im)
                r = i2i(image=bg.convert('RGB').resize((j['w'], j['h']), Image.LANCZOS), strength=j.get('strength', .5), **kw).images[0]
            else: r = pipe(width=j['w'], height=j['h'], **kw).images[0]
        os.makedirs(os.path.dirname(j['out']) or '.', exist_ok=True); r.save(j['out'] + '.part.png'); os.replace(j['out'] + '.part.png', j['out']); print(f"{j['out']} {time.time()-t:.0f}s", flush=True)
    except Exception as e: print('ERREUR', j['out'], e, flush=True); open(j['out'] + '.err', 'w').write(str(e)); time.sleep(5)
