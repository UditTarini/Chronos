/** Negative offset makes the missing section grow clockwise from twelve o'clock.
 * A positive offset keeps the original elapsed-time (Live Log) direction. */
export function ringDashOffset(circumference:number,fraction:number,depleteClockwise=false){
 const safe=Math.max(0,Math.min(1,fraction));
 const gap=circumference*(1-safe);
 return depleteClockwise?-gap:gap;
}
