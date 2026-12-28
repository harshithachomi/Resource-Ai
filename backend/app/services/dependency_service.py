"""NetworkX-powered Resource Dependency & Cascading Impact Service (Objective 5)."""

import networkx as nx
from app.models import ResourceDependency


def build_dependency_graph():
    """Construct NetworkX directed graph from MySQL resource_dependencies."""
    rows = ResourceDependency.query.all()
    edges_data = [r.to_dict() for r in rows]

    graph = nx.DiGraph()
    nodes_meta = {
        "water": {"id": "water", "label": "Water", "unit": "BCM", "status": "active"},
        "electricity": {"id": "electricity", "label": "Electricity", "unit": "GWh", "status": "active"},
        "food": {"id": "food", "label": "Food", "unit": "Tonnes", "status": "active"},
    }
    for key, meta in nodes_meta.items():
        graph.add_node(key, **meta)

    for edge in edges_data:
        weight = float(edge.get("impact_factor") or 0.0)
        desc = edge.get("dependency_description") or "No description available."
        src = edge["source_resource"]
        tgt = edge["target_resource"]
        label = f"{src.title()} → {tgt.title()}"
        provisional = False
        graph.add_edge(
            src,
            tgt,
            weight=weight,
            label=label,
            description=desc,
            provisional=provisional,
        )

    centrality = nx.degree_centrality(graph)
    in_strength = {
        n: round(sum(d["weight"] for _, _, d in graph.in_edges(n, data=True)), 2)
        for n in graph.nodes
    }
    out_strength = {
        n: round(sum(d["weight"] for _, _, d in graph.out_edges(n, data=True)), 2)
        for n in graph.nodes
    }

    nodes = [
        {
            **nodes_meta[n],
            "centrality": round(centrality.get(n, 0), 3),
            "outbound_influence": out_strength[n],
            "inbound_vulnerability": in_strength[n],
        }
        for n in graph.nodes
    ]
    edges = [
        {
            "source": u,
            "target": v,
            "weight": d["weight"],
            "label": d["label"],
            "description": d["description"],
            "provisional": d["provisional"],
        }
        for u, v, d in graph.edges(data=True)
    ]

    insights = [
        f"{e['source'].title()} → {e['target'].title()} (configured impact factor {e['weight']}"
        + (" — provisional: Food model pending" if e["provisional"] else "")
        + f"): {e['description']}"
        for e in edges
    ]

    return {
        "nodes": nodes,
        "edges": edges,
        "insights": insights,
        "methodology": {
            "direct_formula": "Direct Impact (%) = Shock (%) × Configured Impact Factor",
            "indirect_formula": "2-Hop Indirect Impact (%) = Shock (%) × W(source→mid) × W(mid→target) × 0.35",
            "disclaimer": (
                "Impact factors stored in resource_dependencies are illustrative configuration weights "
                "for scenario exploration, not empirical causal measurements."
            ),
        },
    }


def compute_cascade_impact(source_resource, shock_percent):
    """Estimate first- and second-order cascading impact from a shock in one resource."""
    source = (source_resource or "water").lower()
    if source not in ("water", "electricity", "food"):
        raise ValueError("source_resource must be 'water', 'electricity', or 'food'.")

    shock = float(shock_percent)
    graph_data = build_dependency_graph()
    graph = nx.DiGraph()
    for e in graph_data["edges"]:
        graph.add_edge(e["source"], e["target"], weight=e["weight"], label=e["label"])

    impacts = []
    for target in ("water", "electricity", "food"):
        provisional = False
        if target == source:
            impacts.append(
                {
                    "resource": target,
                    "direct_shock_percent": round(shock, 2),
                    "cascading_impact_percent": round(shock, 2),
                    "severity": "High" if abs(shock) >= 20 else ("Medium" if abs(shock) >= 10 else "Low"),
                    "pathway": "Direct Shock Source",
                    "provisional": provisional,
                }
            )
            continue

        direct_w = graph[source][target]["weight"] if graph.has_edge(source, target) else 0.0
        indirect_w = 0.0
        best_path = [source, target]
        for mid in ("water", "electricity", "food"):
            if mid not in (source, target) and graph.has_edge(source, mid) and graph.has_edge(mid, target):
                hop = graph[source][mid]["weight"] * graph[mid][target]["weight"] * 0.35
                if hop > indirect_w:
                    indirect_w = hop
                    best_path = [source, mid, target]

        effective_w = max(direct_w, indirect_w)
        cascading_pct = round(shock * effective_w, 2)
        pathway = (
            f"Direct ({source} → {target}, w={direct_w})"
            if direct_w >= indirect_w and direct_w > 0
            else (
                f"2-Hop ({' → '.join(best_path)}, w={round(indirect_w, 3)})"
                if indirect_w > 0
                else "No configured dependency path"
            )
        )
        impacts.append(
            {
                "resource": target,
                "direct_shock_percent": round(shock, 2),
                "cascading_impact_percent": cascading_pct,
                "severity": "High" if abs(cascading_pct) >= 15 else ("Medium" if abs(cascading_pct) >= 7 else "Low"),
                "pathway": pathway,
                "provisional": provisional,
            }
        )

    return {
        "source": source,
        "shock_percent": shock,
        "impacts": impacts,
        "methodology": graph_data["methodology"],
    }
