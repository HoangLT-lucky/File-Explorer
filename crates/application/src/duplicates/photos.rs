use super::{Kind, Report, Result, checkpoint};

#[derive(Clone, Debug)]
pub struct Photo {
    pub width: u32,
    pub height: u32,
    pub hash: u64,
    pub color: [u8; 3],
}
impl Photo {
    /// Difference hash over area-averaged luminance. Compare mean color too:
    /// all solid colors have the same gradient signature.
    pub fn from_pixels(
        width: u32,
        height: u32,
        w: usize,
        h: usize,
        pixels: impl Iterator<Item = [u8; 3]>,
    ) -> Option<Self> {
        if w < 9 || h < 8 || w > 1536 || h > 1536 {
            return None;
        }
        let mut sums = [0u64; 72];
        let mut counts = [0u64; 72];
        let mut color = [0u64; 3];
        for (n, pixel) in pixels.take(w * h).enumerate() {
            let index = (n / w * 8 / h) * 9 + (n % w) * 9 / w;
            let [r, g, b] = pixel.map(u64::from);
            sums[index] += r * 299 + g * 587 + b * 114;
            counts[index] += 1;
            for (total, value) in color.iter_mut().zip(pixel) {
                *total += u64::from(value);
            }
        }
        if counts.iter().sum::<u64>() != (w * h) as u64 {
            return None;
        }
        for (sum, count) in sums.iter_mut().zip(counts) {
            *sum /= count;
        }
        let mut hash = 0;
        for row in sums.as_chunks::<9>().0 {
            for pair in row.windows(2) {
                hash = (hash << 1) | u64::from(pair[0] > pair[1]);
            }
        }
        Some(Self {
            width,
            height,
            hash,
            color: color.map(|v| (v / (w * h) as u64) as u8),
        })
    }
}
struct Node {
    members: Vec<usize>,
    children: Vec<(u32, usize)>,
}
/// BK-tree radius search. Emit direct pairs only, never infer A≈C via B.
pub(super) fn matches(
    report: &mut Report,
    images: Vec<usize>,
    radius: u32,
    cancel: &dyn Fn() -> bool,
) -> Result<()> {
    let mut tree: Vec<Node> = Vec::new();
    let mut work = 0;
    let mut pairs = 0;
    let mut tick = || {
        work += 1;
        if work > 20_000_000 {
            return Err("Too many image comparisons. Narrow the folder or lower the threshold.");
        }
        checkpoint(cancel)
    };
    for i in images {
        let photo = report.photos[&i].clone();
        let mut pending = if tree.is_empty() {
            vec![]
        } else {
            vec![0usize]
        };
        while let Some(index) = pending.pop() {
            tick()?;
            let node = &tree[index];
            let distance = (photo.hash ^ report.photos[&node.members[0]].hash).count_ones();
            if distance <= radius {
                for &j in &node.members {
                    tick()?;
                    if photo
                        .color
                        .iter()
                        .zip(report.photos[&j].color)
                        .all(|(&a, b)| a.abs_diff(b) <= 40)
                    {
                        pairs += 1;
                        if pairs > 50_000 {
                            return Err(
                                "Too many similar pairs. Narrow the folder or lower the threshold.",
                            );
                        }
                        report.group(Kind::Similar, vec![j, i], Some(distance));
                    }
                }
            }
            pending.extend(
                node.children
                    .iter()
                    .filter(|(edge, _)| edge.abs_diff(distance) <= radius)
                    .map(|&(_, n)| n),
            );
        }
        let mut index = 0;
        while index < tree.len() {
            let node = &tree[index];
            let distance = (photo.hash ^ report.photos[&node.members[0]].hash).count_ones();
            if distance == 0 {
                tree[index].members.push(i);
                break;
            }
            if let Some(&(_, child)) = node.children.iter().find(|&&(edge, _)| edge == distance) {
                index = child;
            } else {
                let next = tree.len();
                tree[index].children.push((distance, next));
                index = next;
            }
        }
        if index == tree.len() {
            tree.push(Node {
                members: vec![i],
                children: vec![],
            });
        }
    }
    Ok(())
}
