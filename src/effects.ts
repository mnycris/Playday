import * as T from 'three'
import {shadow,paint} from './court.ts'
import type {Ball,Position} from './contract.ts'
import {timeToFloor} from './ballistics.ts'

const glow=paint(128,128,g=>{
  const color=g.createRadialGradient(52,42,1,64,64,64)
  color.addColorStop(0,'#ffffe8');color.addColorStop(.45,'#fbff34')
  color.addColorStop(.8,'#ceff04');color.addColorStop(.82,'#40542f')
  color.addColorStop(.9,'#35442b');color.addColorStop(.92,'#ffffff')
  g.fillStyle=color;g.beginPath();g.arc(64,64,64,0,Math.PI*2);g.fill()
})
const v=new T.Vector3(),forward=new T.Vector3(0,0,1)

export class Effects {
  root=new T.Group()
  private ball=new T.Sprite(new T.SpriteMaterial({map:glow,depthTest:false,depthWrite:false}))
  private shadow=shadow(.51,.43,.54)
  private trail=new T.Mesh(new T.ConeGeometry(1,1,8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffff7b,transparent:true,opacity:.58,depthWrite:false}))
  private bounce=new T.Mesh(new T.RingGeometry(.87,1,32),new T.MeshBasicMaterial({color:0xffffca,transparent:true,depthWrite:false}))
  private target=new T.Mesh(new T.RingGeometry(.88,1,36),new T.MeshBasicMaterial({color:0xfffa93,transparent:true,opacity:.8,depthWrite:false}))
  private flash=new T.Mesh(new T.RingGeometry(.82,1,10),new T.MeshBasicMaterial({color:0xfff9a4,transparent:true,depthWrite:false}))
  private sparks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),48)
  private pieces=Array.from({length:48},()=>({pos:new T.Vector3(),vel:new T.Vector3(),life:0,duration:1}))
  private dummy=new T.Object3D()
  private next=0
  private contactAge=1
  private bounceAge=1
  private impactAge=1
  constructor(){
    this.ball.renderOrder=10
    this.bounce.rotation.x=this.target.rotation.x=-Math.PI/2
    this.sparks.frustumCulled=false
    this.sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.ball,this.trail,this.shadow,this.bounce,this.target,this.flash,this.sparks)
  }
  reset(){
    for(const p of this.pieces)p.life=0
    this.bounceAge=this.impactAge=this.contactAge=1
  }
  hit(at:Position,perfect:boolean){
    this.flash.position.copy(at)
    this.flash.material.color.set(perfect?0xffde30:0xfffdf1)
    this.impactAge=this.contactAge=0
    this.burst(at,perfect?11:6,false)
  }
  skip(at:Position){
    this.bounceAge=this.contactAge=0
    this.bounce.position.set(at.x,.028,at.z)
    this.burst(at,4,true)
  }
  burst(at:Position,count:number,dust:boolean){
    for(let i=0;i<count;i++){
      const index=this.next++%this.pieces.length,p=this.pieces[index]
      const angle=Math.PI*2*i/count
      p.pos.copy(at)
      p.vel.set(Math.sin(angle)*3,.7+Math.random()*2,Math.cos(angle)*3)
      p.duration=p.life=dust?.24:.31
      this.sparks.setColorAt(index,new T.Color(dust?0xcaefff:i%2?0xffe738:0xffffe0))
    }
    this.sparks.instanceColor!.needsUpdate=true
  }
  update(dt:number,camera:T.Camera,b:Ball,live:boolean,incoming:boolean){
    const age=this.contactAge+=dt
    const size=Math.max(.31,camera.position.distanceTo(v.copy(b))*.016)
    this.ball.position.set(b.x,Math.max(b.y,size*.31),b.z)
    this.ball.scale.setScalar(size)
    this.ball.visible=this.shadow.visible=live
    this.shadow.position.set(b.x,.023,b.z)
    this.shadow.material.opacity=.58/(1+b.y*.32)
    this.trail.visible=live && Math.abs(b.vz)>2
    if(this.trail.visible){
      v.set(b.vx,b.vy,b.vz)
      const length=Math.min(age,.095)*v.length()
      this.trail.position.copy(this.ball.position).addScaledVector(v.normalize(),-length*.5)
      this.trail.quaternion.setFromUnitVectors(forward,v)
      this.trail.scale.set(size*.35,size*.35,length)
      this.trail.material.color.set(b.spin==='top'?0xffa43f:b.spin==='slice'?0x71ffff:0xffff91)
    }
    const t=timeToFloor(b)
    this.target.visible=live&&incoming&&b.bounces===0&&t<.75
    if(this.target.visible){
      this.target.scale.setScalar(.44+t*.46)
      this.target.position.set(b.x+t*b.vx,.025,b.z+t*b.vz)
    }
    const bounce=(this.bounceAge+=dt)/.34
    this.bounce.visible=bounce<1
    this.bounce.scale.setScalar(.18+bounce*.6)
    this.bounce.material.opacity=1-bounce
    const f=(this.impactAge+=dt)/.19
    this.flash.visible=f<1
    this.flash.scale.setScalar(.12+f*.65)
    this.flash.quaternion.copy(camera.quaternion)
    this.flash.material.opacity=1-f
    let j=0
    for(const p of this.pieces){
      p.life=Math.max(0,p.life-dt)
      p.vel.y-=11*dt
      this.dummy.position.copy(p.pos.addScaledVector(p.vel,dt))
      this.dummy.rotation.set(j,p.life*10,j*9)
      this.dummy.scale.set(.08,.15,.06).multiplyScalar(p.life/p.duration)
      this.dummy.updateMatrix()
      this.sparks.setMatrixAt(j++,this.dummy.matrix)
    }
    this.sparks.instanceMatrix.needsUpdate=true
  }
}
