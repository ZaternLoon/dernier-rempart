"""Générateur par lots SDXL sur CPU (bf16/AMX). Usage : gen.py <modele> <jobs.json>
Chaque job : {out, prompt, neg?, w, h, steps?, cfg?, seed?, init?, strength?}. Les sorties existantes sont sautées."""
import sys, json, os, time, gc
import torch
from PIL import Image
from diffusers import StableDiffusionXLPipeline, StableDiffusionXLImg2ImgPipeline, DPMSolverMultistepScheduler
model, jobs = sys.argv[1], json.load(open(sys.argv[2]))
jobs = [j for j in jobs if not os.path.exists(j['out'])]
if not jobs: print('rien à faire'); sys.exit()
torch.set_num_threads(int(os.environ.get('GTHREADS', '4')))
NEG = "photo, photorealistic, 3d render, blurry, low quality, jpeg artifacts, text, watermark, signature, logo, ui, frame, border, deformed, disfigured, extra limbs, cropped"
t0 = time.time()
pipe = StableDiffusionXLPipeline.from_pretrained(model, torch_dtype=torch.bfloat16, use_safetensors=True, low_cpu_mem_usage=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True, algorithm_type='dpmsolver++')
pipe.set_progress_bar_config(disable=True)
emb = {}
with torch.inference_mode():
    for j in jobs:
        k = (j['prompt'], j.get('neg', NEG))
        if k not in emb: emb[k] = pipe.encode_prompt(k[0], negative_prompt=k[1], device='cpu', num_images_per_prompt=1, do_classifier_free_guidance=True)
pipe.text_encoder = None; pipe.text_encoder_2 = None; gc.collect()
pipe.unet.to(memory_format=torch.channels_last); pipe.vae.to(memory_format=torch.channels_last)
i2i = StableDiffusionXLImg2ImgPipeline(vae=pipe.vae, text_encoder=None, text_encoder_2=None, tokenizer=pipe.tokenizer, tokenizer_2=pipe.tokenizer_2, unet=pipe.unet, scheduler=pipe.scheduler)
i2i.set_progress_bar_config(disable=True)
print(f'pret {time.time()-t0:.0f}s, {len(jobs)} jobs', flush=True)
for j in jobs:
    t = time.time(); pe, ne, pp, np_ = emb[(j['prompt'], j.get('neg', NEG))]
    kw = dict(prompt_embeds=pe, negative_prompt_embeds=ne, pooled_prompt_embeds=pp, negative_pooled_prompt_embeds=np_,
              num_inference_steps=j.get('steps', 22), guidance_scale=j.get('cfg', 6.5), generator=torch.Generator('cpu').manual_seed(j.get('seed', 7)))
    with torch.inference_mode():
        if j.get('init'):
            im = Image.open(j['init']).convert('RGBA'); bg = Image.new('RGBA', im.size, j.get('bg', '#8a8a92')); bg.alpha_composite(im)
            im = bg.convert('RGB').resize((j['w'], j['h']), Image.LANCZOS)
            r = i2i(image=im, strength=j.get('strength', .5), **kw).images[0]
        else:
            r = pipe(width=j['w'], height=j['h'], **kw).images[0]
    os.makedirs(os.path.dirname(j['out']), exist_ok=True); r.save(j['out'])
    print(f"{os.path.basename(j['out'])} {time.time()-t:.0f}s", flush=True)
