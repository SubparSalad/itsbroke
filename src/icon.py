# It's Broke icon: a cracked 8-bit gold coin on the site's dark purple.
from PIL import Image
BG,GOLD,SHADE,GLINT=(20,11,46),(255,225,77),(232,133,43),(255,255,255)
H=["....XXXXXX....",
   "..XXXXXXXXXX..",
   "..XXXXXXXXXX..",
   ".XXXXooooXXXX.",
   ".XXXoXXXXoXXX.",
   ".XXXoXXXXoXXX.",
   ".XXXoXXXXoXXX.",
   ".XXXoXXXXoXXX.",
   ".XXXXooooXXXX.",
   "..XXXXXXXXXX..",
   "..XXXXXXXXXX..",
   "....XXXXXX...."]          # o is the stamped ring that makes it a coin
GAP=[7,7,8,8,7,7,8,8,7,7,8,8,7,7]          # crack column, row by row: a clean zigzag
def grid():
    g=[[None]*16 for _ in range(16)]
    for y,row in enumerate(H):
        for x,c in enumerate(row):
            if c==".": continue
            gx=1+x; col=SHADE if c=="o" else GOLD
            if gx<GAP[y]: g[1+y][gx]=col         # left half stays put
            if gx>GAP[y+1]: g[2+y][gx]=col       # right half has dropped a pixel
    for y in range(16):                          # shade the right half's lower edge
        for x in range(8,16):
            if g[y][x]==GOLD and y>=8 and (y==15 or g[y+1][x] is None): g[y][x]=SHADE
    g[3][4]=GLINT;g[3][5]=GLINT;g[4][4]=GLINT
    return g
G=grid()
def png(size,round_corners=True,pad=0):
    cell=size//(16+2*pad); off=(size-cell*16)//2
    im=Image.new("RGBA",(size,size),BG+(255,) if not round_corners else (0,0,0,0))
    px=im.load()
    if round_corners:
        c=max(1,size//16)
        for y in range(size):
            for x in range(size):
                dx=min(x,size-1-x)//c; dy=min(y,size-1-y)//c
                if dx+dy>=2 or size<=16 and dx+dy>=1: px[x,y]=BG+(255,)
    for y in range(16):
        for x in range(16):
            if G[y][x]:
                for j in range(cell):
                    for i in range(cell): px[off+x*cell+i,off+y*cell+j]=G[y][x]+(255,)
    return im
def svg():
    hexc=lambda c:"#%02X%02X%02X"%c
    out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">',
         '<title>It\'s Broke</title>',
         f'<path fill="{hexc(BG)}" d="M2 0h12v1h1v1h1v12h-1v1h-1v1H2v-1H1v-1H0V2h1V1h1z"/>']
    for col in (GOLD,SHADE,GLINT):
        d=[]
        for y in range(16):
            x=0
            while x<16:
                if G[y][x]==col:
                    x0=x
                    while x<16 and G[y][x]==col: x+=1
                    d.append(f"M{x0} {y}h{x-x0}v1h-{x-x0}z")
                else: x+=1
        out.append(f'<path fill="{hexc(col)}" d="{"".join(d)}"/>')
    return "\n".join(out)+"\n</svg>\n"
if __name__=="__main__":
    import json
    open("icons/favicon.svg","w").write(svg())
    png(48).save("icons/favicon.ico",sizes=[(16,16),(32,32),(48,48)])
    png(180,round_corners=False,pad=1).save("icons/apple-touch-icon.png")
    png(192).save("icons/icon-192.png"); png(512).save("icons/icon-512.png")
    png(512,round_corners=False,pad=2).save("icons/icon-maskable-512.png")
    json.dump({"name":"It's Broke","short_name":"It's Broke","description":"Tech repair, custom builds and home networks in southeast North Dakota.",
      "start_url":"/","display":"browser","background_color":"#140B2E","theme_color":"#140B2E",
      "icons":[{"src":"/icon-192.png","sizes":"192x192","type":"image/png"},{"src":"/icon-512.png","sizes":"512x512","type":"image/png"},
               {"src":"/icon-maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},open("icons/site.webmanifest","w"),indent=2)
    # contact sheet to look at
    sheet=Image.new("RGB",(760,300),(255,255,255)); sheet.paste((40,40,44),(380,0,760,300))
    for bx in (0,380):
        x=20
        for s in (16,32,48,180):
            im=png(s) if s!=180 else png(180,round_corners=False,pad=1)
            sheet.paste(im,(bx+x,30),im); x+=s+24
        big=png(16).resize((64,64),Image.NEAREST); sheet.paste(big,(bx+20,220),big)
    sheet.save("icons/sheet.png")
    for r in G: print("".join("#" if c==GOLD else "s" if c==SHADE else "o" if c==GLINT else "." for c in r))
