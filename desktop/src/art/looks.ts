// Which rare looks a plant can wear, and where.
//
// Most looks are drawn on the petals. On a plant with tiny petals, or none, that can't be seen, so
// those plants wear the look on their leaves instead (flora.ts, wornLook). The lists were measured:
// every plant was drawn plain and with each look, and a look that changed less than about a tenth of
// the picture went on the list. Add a new small-flowered plant here if its looks don't show.
const list = (s: string) => new Set(s.split(" "));
const ON_LEAVES: Record<string, Set<string>> = {
  twotone: list("daisy grass lupin apple crabapple primrose lily rush floweringrush foxglove hazel honeysuckle thrift marram myrtle bogbean snowdrop birch crocus orchid aloe protea mint sweetpea pear balm magnolia iris watermint meadowsweet bluebell elder hydrangea seaholly stonecrop bogcotton royalfern marshmallow juniper edelweiss pine fuchsia clover buttercup harebell cherry tulip lavender marigold forgetmenot waterhyacinth rose woodanemone columbine rockrose seadaisy cattail marshorchid globeflower holly aster cosmos sunflower daffodil peony loosestrife cuckooflower fern bleedingheart samphire valerian sundew raggedrobin asphodel jasmine cyclamen heather birdofparadise"),
  striped: list("grass lupin crabapple rush floweringrush foxglove hazel honeysuckle thrift marram redhotpoker pitcher myrtle snowdrop birch crocus aloe protea mint sweetpea balm magnolia iris watermint meadowsweet bluebell elder hydrangea seaholly agapanthus bogcotton royalfern juniper pine fuchsia clover harebell tulip lavender rockrose cattail globeflower holly amaryllis peony fern bleedingheart samphire valerian sundew heather gentian birdofparadise"),
  speckled: list("grass crabapple rush floweringrush foxglove hazel honeysuckle thrift marram redhotpoker pitcher myrtle snowdrop birch crocus orchid aloe protea poppy mint sweetpea balm magnolia iris watermint meadowsweet bluebell elder hydrangea seaholly agapanthus bogcotton royalfern hellebore juniper aconite pine fuchsia clover harebell tulip lavender rose rockrose cattail globeflower holly camellia amaryllis passion hibiscus cornflower cosmos quince daffodil peony lotus fern bleedingheart samphire valerian hornedpoppy sundew heather gentian birdofparadise bluepoppy"),
  ruffled: list("grass lupin crabapple rush floweringrush foxglove hazel honeysuckle thrift marram redhotpoker pitcher myrtle bogbean snowdrop birch crocus orchid aloe protea poppy mint sweetpea balm magnolia iris watermint meadowsweet bluebell elder hydrangea seaholly agapanthus bogcotton royalfern juniper pine fuchsia clover harebell tulip lavender gorse rockrose cattail marshorchid globeflower holly amaryllis peony fern bleedingheart samphire valerian hornedpoppy sundew raggedrobin heather gentian birdofparadise bluepoppy"),
  curled: list("grass lupin crabapple rush floweringrush foxglove hazel honeysuckle thrift marram redhotpoker pitcher myrtle snowdrop birch crocus orchid aloe protea mint sweetpea balm magnolia iris watermint meadowsweet bluebell elder hydrangea seaholly agapanthus bogcotton royalfern juniper aconite pine fuchsia clover harebell tulip lavender gorse cattail marshorchid holly amaryllis lotus fern bleedingheart violet samphire valerian sundew cyclamen heather gentian birdofparadise"),
  frost: list("crabapple rush birch royalfern juniper cattail holly fern sundew"),
  glow: list("hazel pitcher myrtle birch royalfern pine sunflower fern samphire"),
};
export const onLeaves = (look: string, species?: string) => !!species && !!ON_LEAVES[look]?.has(species);

// Double, ruffled and curled are about the shape of the petals, so a new plant only gets one of them
// when it has petals to show it. A plant already grown with such a look keeps it.
const NOTHING_TO_DOUBLE = list("grass lupin rush foxglove hazel honeysuckle marram redhotpoker pitcher myrtle snowdrop birch crocus aloe protea mint sweetpea balm magnolia iris bluebell seaholly royalfern aconite pine fuchsia harebell tulip lavender gorse seadaisy cattail aster lotus fern bleedingheart samphire cyclamen heather gentian birdofparadise");
// These change the whole plant's colour or size, and on a few plants that is hard to tell from the plain one.
const HARD_TO_TELL: Record<string, Set<string>> = {
  silver: list("thrift pitcher edelweiss forgetmenot woodanemone seadaisy aster heather crocus hellebore lavender violet sundew"),
  night: list("rush birch cattail"), tiny: list("fern"),
};
export const canWear = (look: string, species: string) =>
  look === "double" ? !NOTHING_TO_DOUBLE.has(species) : look === "ruffled" || look === "curled" ? !onLeaves(look, species) : !HARD_TO_TELL[look]?.has(species);
