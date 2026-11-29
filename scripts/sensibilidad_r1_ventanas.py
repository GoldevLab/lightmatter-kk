# Ventanas donde el modelo MODEL3.RFM se separa de R1.DAT, ruido de los datos y efecto de la malla.
# Uso: python3 scripts/sensibilidad_r1_ventanas.py
import sys
sys.argv=["x","/tmp/unused"]
import pathlib as _p; sys.path.insert(0,str(_p.Path(__file__).resolve().parent))
import compare_kuzmenko as C, numpy as np, pathlib, tempfile
tmp=pathlib.Path(tempfile.mkdtemp())
d=np.loadtxt(C.R1); w,R=d[:,0],d[:,1]
einf,osc=C.read_rfm(C.MODEL3)
Rm=C.reflectivity(C.lorentz(w,einf,osc))
print("ventana   RMS(Rmodelo-Rdato)   Rdato_medio  Rmodelo_medio")
for a,b in [(20,150),(150,200),(200,225),(225,255),(255,300),(300,400),(400,500),(500,700),(700,4000)]:
    m=(w>a)&(w<b); print(f"{a:4d}-{b:4d}  {np.sqrt(np.mean((Rm[m]-R[m])**2)):.4f}   {R[m].mean():.4f} {Rm[m].mean():.4f}  n={m.sum()}")
# paso de muestreo cerca del pico y ruido de los datos
m=(w>225)&(w<255); print("paso en el pico: %.3f cm-1, puntos %d"%(np.median(np.diff(w[m])),m.sum()))
# ruido de alta frecuencia en R (segunda diferencia) en zona plana 1000-4000
m=(w>1000)&(w<4000); sd=np.std(np.diff(R[m],2))/np.sqrt(6)
print("ruido estimado de R (2a dif., 1000-4000 cm-1): %.1e"%sd)
for mesh in ["full","half"]:
    lm=C.run_lightmatter([C.R1],mesh,"tails",tmp,"m_"+mesh)
    ww=lm["w"]; pk=(ww>200)&(ww<280)
    print(mesh,"puntos ancla",lm["info"]["anclas_interiores"],"pico e2=%.1f"%lm["eps2"][pk].max(),"rmseR=%.1e"%lm["info"]["rmse_R"])
