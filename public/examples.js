import {makeSprite,makeBlock as b,starter} from './model.js'

const fox=starter()
fox.scene='Meadow'
function example(slug,title,kind,scene,tip,steps,extra){
  const s=makeSprite(kind)
  const loop=b('forever')
  loop.body=steps
  s.scripts=[{x:30,y:45,blocks:[b('flag'),loop]},{x:45,y:390,blocks:extra}]
  return {slug,tip,project:{title,scene,sprites:[s]}}
}
export const examples=[
  {slug:'run',project:fox,tip:'Press space to change color'},
  example('star','Shooting Star','Star','Space','Spin through space',
    [b('right',10),b('move',6),b('wait',.04)],[b('stopClicked'),b('xy'),b('sound','Chime')]),
  example('ghost','Ghost Chase','Ghost','Sunset','Click the ghost to catch it',
    [b('glide',1,'random position'),b('next')],[b('click'),b('sound','Boing'),b('sayFor','Caught me!',1)]),
  example('pop','Pop Party','Ball','Sky','Click the ball to pop it',
    [b('grow',3),b('wait',.04)],[b('click'),b('sound','Pop'),b('size',40),b('goto')])
]
