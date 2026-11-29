# Sensibilidad de la altura del pico de eps2 en R1.DAT a eps_inf, colas y ruido (capitulo 13 de la tesis).
# Uso: cargo build --release --example spectrum_bench && python3 scripts/sensibilidad_r1.py  (tarda unos minutos)
import sys, pathlib, tempfile, subprocess
sys.argv=["x","/tmp/unused"]
import pathlib as _p; sys.path.insert(0,str(_p.Path(__file__).resolve().parent))
import compare_kuzmenko as C
import numpy as np
tmp=pathlib.Path(tempfile.mkdtemp())
data=np.loadtxt(C.R1)
w0,R0=data[:,0],data[:,1]
band=(w0>150)&(w0<700)
print("R datos en 225-255: min %.4f max %.4f ; en 150-700 min %.4f"%(R0[(w0>225)&(w0<255)].min(),R0[(w0>225)&(w0<255)].max(),R0[band].min()))
print("datos: puntos",len(w0),"rango",w0.min(),w0.max())
einf,osc=C.read_rfm(C.MODEL3)
def run(files,mesh,edges,tag,eps=None):
    tsv=tmp/f"{tag}.tsv"
    cmd=[str(C.BENCH),"r",",".join(map(str,files)),"2000",mesh,"auto","100",str(tsv),edges]+([str(eps)] if eps is not None else [])
    p=subprocess.run(cmd,capture_output=True,text=True,cwd=C.ROOT)
    g=np.loadtxt(tsv,skiprows=1); f=np.loadtxt(str(tsv)+".fit",skiprows=1)
    hf=dict(x.split("=",1) for x in next(l for l in p.stdout.splitlines() if l.startswith("mesh=")).split() if "=" in x)
    w=g[:,0]; m=(w>150)&(w<700)
    pk=(w>200)&(w<280)
    return dict(einf=float(hf["eps_inf"]),pk2=g[pk,2].max(),wpk=w[pk][g[pk,2].argmax()],e1min=g[m,1].min(),rmse=float(np.sqrt(np.mean((f[:,1]-f[:,2])**2))))
print("== R1.DAT: efecto de eps_inf y colas (modelo Kuzmenko: pico eps2=559, eps1min=-268.6, einf=4.993)")
for edges in ["tails","auto"]:
    for eps in [None,4.0,4.5,4.993,5.5,6.0]:
        r=run([C.R1],"full",edges,"a",eps)
        print(f"colas={edges:5s} eps_inf={'auto' if eps is None else eps!s:5s} -> einf={r['einf']:.3f} pico_e2={r['pk2']:.1f}@{r['wpk']:.1f} e1min={r['e1min']:.1f} rmseR={r['rmse']:.1e}")
print("== Recuperacion de Model3 con RUIDO en R (verdad: pico eps2, eps1min)")
w=np.linspace(w0.min(),w0.max(),len(w0)); 
Rm=C.reflectivity(C.lorentz(w0,einf,osc))
truth=C.lorentz(np.linspace(20,4000,2000),einf,osc)
ww=np.linspace(20,4000,2000)
pk=(ww>200)&(ww<280); m=(ww>150)&(ww<700)
print("verdad: pico_e2=%.1f e1min=%.1f"%(truth.imag[pk].max(),truth.real[m].min()))
rng=np.random.default_rng(1)
for sig in [0,1e-3,3e-3,8e-3]:
    out=[]
    for k in range(6 if sig else 1):
        Rn=Rm+rng.normal(0,sig,len(Rm)); Rn=np.clip(Rn,1e-6,1)
        p=tmp/"n.dat"; np.savetxt(p,np.c_[w0,Rn],fmt="%.10e")
        r=run([p],"full","tails","n"); out.append((r["pk2"],r["e1min"],r["einf"]))
    o=np.array(out)
    print(f"ruido={sig:.0e}: pico_e2 {o[:,0].mean():.1f}±{o[:,0].std():.1f}  e1min {o[:,1].mean():.1f}±{o[:,1].std():.1f}  einf_est {o[:,2].mean():.3f}")
