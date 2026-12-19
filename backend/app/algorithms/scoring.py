"""Only image content enters the classifier. No names, order, timestamps or labels."""

import torch


def relative_scores(vec, text, groups, adjustment=0):
    logits = (vec @ text.T) * 100
    parts = logits.split([len(group) for group in groups])
    sims = torch.stack(
        [torch.logsumexp(g, 0) - torch.tensor(len(g)).log() for g in parts]
    )
    return [round(v, 2) for v in ((sims + adjustment).softmax(0) * 100).tolist()]
