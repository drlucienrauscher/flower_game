// One art pixel is the same size everywhere in the garden: meadow, flowers, pollen and bees.
/** Screen pixels of an art pixel where there is room, by how wide the garden is: a small one is seen from close by. */
export const dotFor = (wide: number) => (wide <= 3 ? 6 : wide <= 5 ? 4 : 3)
/** And as the window allows. */
export const pixel = $state({ dot: dotFor(3) })
