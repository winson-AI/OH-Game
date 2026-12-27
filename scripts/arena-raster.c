// Orthographic, vertex-coloured triangle rasterizer for software GL hosts.
// All storage belongs to this WebAssembly instance. Camera, bones and object
// transforms come directly from Three.js. The game continues to own animation.
typedef unsigned int u32;
typedef struct {float x,y,z;} Vec;
typedef struct {float m[16];} Matrix;
typedef struct {Vec pos, normal, color; float weights[4]; u32 joints[4];} Vertex;
typedef struct {Vec pos, color;} Screen;

static Screen projected[16384];
static int width,height;
static u32 *image;
static float *depth;
static Matrix camera;
static float lut[4096];

static inline float max(float a,float b){return a>b?a:b;}
static inline float min(float a,float b){return a<b?a:b;}
static inline Vec scale(Vec v,float s){return (Vec){v.x*s,v.y*s,v.z*s};}
static inline Vec add(Vec a,Vec b){return (Vec){a.x+b.x,a.y+b.y,a.z+b.z};}
static inline float dot(Vec v,Vec u){return v.x*u.x+v.y*u.y+v.z*u.z;}
static inline Vec mul(const Matrix *m,Vec v,float w){
  const float *a=m->m;
  return (Vec){a[0]*v.x+a[4]*v.y+a[8]*v.z+w*a[12],
               a[1]*v.x+a[5]*v.y+a[9]*v.z+w*a[13],
               a[2]*v.x+a[6]*v.y+a[10]*v.z+w*a[14]};
}

void init(void){
  // Filmic colour curve followed by an approximate linear -> sRGB transfer.
  for(int i=0;i<4096;i++){
    float x=(float)i/1024;
    float y=x*(2.51f*x+.03f)/(x*(2.43f*x+.59f)+.14f);
    lut[i]=min(255,255*__builtin_sqrtf(y)+.5f);
  }
}

void begin(int w,int h,u32 *rgba,float *z,const Matrix *vp){
  width=w; height=h; image=rgba; depth=z; camera=*vp;
  // An empty pixel has no depth. No need to initialize the depth buffer.
  __builtin_memset(image,0,w*h*4);
}

static inline float display(float v){
  return lut[(int)min(4095,max(0,v*1024))];
}

static inline void shade(Screen *s,Vec p,Vec n,Vec dye,float gloss){
  Vec v=mul(&camera,p,1);
  s->pos=(Vec){(v.x+1)*(.5f*width)-.5f,(1-v.y)*(.5f*height)-.5f,v.z};
  n=scale(n,1/__builtin_sqrtf(max(dot(n,n),1.e-18f)));
  float key=max(0,dot(n,(Vec){-.409f,.853f,-.324f}));
  float fill=max(0,dot(n,(Vec){.517f,.438f,.731f}));
  float sky=n.y*.5f+.5f;
  float highlight=max(0,dot(n,(Vec){-.47f,.871f,.141f}));
  highlight*=highlight; highlight*=highlight; highlight*=highlight;
  highlight*=highlight*gloss;
  s->color=(Vec){
    display(dye.x*(.15f+.27f*sky+.69f*key+.25f*fill)+highlight),
    display(dye.y*(.11f+.37f*sky+.60f*key+.35f*fill)+.9f*highlight),
    display(dye.z*(.08f+.44f*sky+.42f*key+.38f*fill)+.65f*highlight)};
}

// Pixel centers in the orthographic projection have affine barycentrics.
// Use the same visible surface for all actors, weapons, scenery and spells.
static inline void triangle(const Screen *a,const Screen *b,const Screen *c,int twoSided){
  float ax=a->pos.x,ay=a->pos.y,bx=b->pos.x,by=b->pos.y,cx=c->pos.x,cy=c->pos.y;
  float det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  // Screen Y points down. Match Three's FrontSide on solid primitives
  // but keep both sides of the skinned costume, hair and cloth meshes.
  if((!twoSided && det>=0) || __builtin_fabsf(det)<1.e-7f)return;
  int x0=(int)__builtin_ceilf(max(0,min(ax,min(bx,cx))));
  int x1=(int)__builtin_floorf(min(width-1,max(ax,max(bx,cx))));
  if(x1<x0)return;
  int y0=(int)__builtin_ceilf(max(0,min(ay,min(by,cy))));
  int y1=(int)__builtin_floorf(min(height-1,max(ay,max(by,cy))));
  if(y1<y0)return;
  float inv=1/det;
  float ux=(cy-ay)*inv,uy=(ax-cx)*inv,vx=(ay-by)*inv,vy=(bx-ax)*inv;
  float z=a->pos.z,zu=b->pos.z-z,zv=c->pos.z-z;
  for(int y=y0;y<=y1;y++){
    float u=(x0-ax)*ux+(y-ay)*uy,v=(x0-ax)*vx+(y-ay)*vy;
    int i=y*width+x0;
    for(int x=x0;x<=x1;x++,i++,u+=ux,v+=vx){
      // Barycentric coordinates vary linearly along a scanline. Once past
      // an edge and moving farther out, no later pixel can be inside.
      if(u<-.00001f){if(ux<=0)break;continue;}
      if(v<-.00001f){if(vx<=0)break;continue;}
      if(u+v>1.00001f){if(ux+vx>.000001f)break;continue;}
      float d=z+u*zu+v*zv;
      if(image[i]&&d>=depth[i])continue;
      depth[i]=d;
      Vec color=add(scale(a->color,1-u-v),add(scale(b->color,u),scale(c->color,v)));
      image[i]=0xff000000u|(u32)color.x|((u32)color.y<<8)|((u32)color.z<<16);
    }
  }
}

static inline void draw(const u32 *index,int count,int twoSided){
  for(int i=0;i<count;i+=3)
    triangle(&projected[index[i]],&projected[index[i+1]],&projected[index[i+2]],twoSided);
}

void instances(const Vertex *vertices,int n,const u32 *index,int count,
               const Matrix *transforms,const Vec *tints,int copies,float gloss){
  for(int j=0;j<copies;j++){
    const Matrix *m=transforms+j;
    const float *a=m->m;
    // Inverse transpose for orthogonal axes with non-uniform scales.
    float sx=1/(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
    float sy=1/(a[4]*a[4]+a[5]*a[5]+a[6]*a[6]);
    float sz=1/(a[8]*a[8]+a[9]*a[9]+a[10]*a[10]);
    for(int i=0;i<n;i++){
      Vec normal=vertices[i].normal;
      Vec norm=mul(m,(Vec){normal.x*sx,normal.y*sy,normal.z*sz},0);
      shade(projected+i,mul(m,vertices[i].pos,1),norm,tints[j],gloss);
    }
    draw(index,count,0);
  }
}

void skin(const Vertex *vertices,int n,const u32 *index,int count,
          const Matrix *bones,float gloss){
  for(int i=0;i<n;i++){
    const Vertex *v=vertices+i;
    if(v->weights[0]==1 && !v->weights[1] && !v->weights[2] && !v->weights[3]){
      const Matrix *bone=bones+v->joints[0];
      shade(projected+i,mul(bone,v->pos,1),mul(bone,v->normal,0),v->color,gloss);
      continue;
    }
    Vec p={0},normal={0};
    for(int k=0;k<4;k++){
      float weight=v->weights[k];
      if(weight==0)continue;
      const Matrix *bone=bones+v->joints[k];
      p=add(p,scale(mul(bone,v->pos,1),weight));
      normal=add(normal,scale(mul(bone,v->normal,0),weight));
    }
    shade(projected+i,p,normal,v->color,gloss);
  }
  draw(index,count,1);
}
