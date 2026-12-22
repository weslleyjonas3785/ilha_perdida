
## Personagem modular (hero.js)
- `hero.bin`: `[u32][JSON {parts:[{key,slot,name,off,len,nv,ni,i32,mats}], hide:{garment: bitset dos triângulos do corpo cobertos}}]` + blocos (pos, nrm, tan, uv, joints, weights, idx).
- `GARMENT` (item → peça), `outfit(look)` monta corpo (sem os triângulos cobertos) + roupas (`look.heq`) + cabelo; cores: `look.skin`, `look.hair`, `shirtCol` (camiseta), `shortCol` (bermuda), `shoeCol` (tênis); shader ORIG `u_recol/u_recolLum`.
- Gerador: `/tmp/hero/build_mod.py` (não versionado) a partir do GLB original.
