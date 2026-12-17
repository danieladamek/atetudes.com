import numpy as np; from PIL import Image, ImageFilter
rng=np.random.default_rng(7)
def noise(w,h,sx,sy):
    a=rng.random((max(2,h//sy+2),max(2,w//sx+2))); im=Image.fromarray((a*255).astype('uint8')).resize((w,h),Image.BICUBIC); return np.asarray(im)/255.
def grain(w,h):
    warp=noise(w,h,420,90)*26+noise(w,h,900,200)*60
    y=np.arange(h)[:,None]+warp; rings=.5+.5*np.sin(y/5.2+noise(w,h,700,40)*7); fine=noise(w,h,160,2); pores=noise(w,h,46,1)
    return rings,fine,pores
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
def rose(w,h,n,dark=1.):
    r,f,p=grain(w,h); c=mix(np.array([38,20,16.]),np.array([98,52,36.]),np.clip(.42*r+.5*f,0,1)); c=mix(c,np.array([20,10,9.]),np.clip((p-.72)*3,0,.8)); Image.fromarray(np.clip(c*dark,0,255).astype('uint8')).save(n,quality=82)
def maple(w,h,n):
    r,f,p=grain(w,h); x=np.arange(w)[None,:]+noise(w,h,90,130)*60; fl=.5+.5*np.sin(x/15+noise(w,h,60,200)*5); c=mix(np.array([226,186,128.]),np.array([247,221,174.]),np.clip(.55*fl+.3*f+.12*r,0,1)); Image.fromarray(np.clip(c,0,255).astype('uint8')).save(n,quality=82)
rose(2000,700,'rose.jpg'); rose(1200,900,'rose2.jpg',.72); maple(2000,500,'maple.jpg')
