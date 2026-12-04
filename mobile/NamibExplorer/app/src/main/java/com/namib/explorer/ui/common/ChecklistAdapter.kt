package com.namib.explorer.ui.common

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import com.namib.explorer.R
import com.namib.explorer.data.models.ChecklistItem
import com.namib.explorer.databinding.ItemChecklistBinding

class ChecklistAdapter(
    private val onToggle: (ChecklistItem) -> Unit
) : RecyclerView.Adapter<ChecklistAdapter.ChecklistViewHolder>() {
    private var items: List<ChecklistItem> = emptyList()

    fun submitList(newItems: List<ChecklistItem>) {
        // The screen re-collects the whole mission state every poll tick, so an equal
        // list must not trigger a full rebind — that would flicker the checkboxes.
        if (items == newItems) return
        items = newItems
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ChecklistViewHolder {
        val binding = ItemChecklistBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return ChecklistViewHolder(binding)
    }

    override fun onBindViewHolder(holder: ChecklistViewHolder, position: Int) = holder.bind(items[position])
    override fun getItemCount(): Int = items.size

    inner class ChecklistViewHolder(private val binding: ItemChecklistBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(item: ChecklistItem) {
            binding.checklistBox.isChecked = item.completed
            binding.checklistTitle.text = item.title
            binding.checklistDetail.text = item.detail
            binding.checklistCategory.text = item.category
            binding.checklistPriority.text = item.priority
            binding.checklistBox.setOnClickListener { onToggle(item) }
            binding.root.setOnClickListener { onToggle(item) }
            val priorityColor = when (item.priority) {
                "HIGH" -> R.color.red_500
                "MED" -> R.color.amber_500
                else -> R.color.sky_400
            }
            binding.checklistPriority.setTextColor(binding.root.context.getColor(priorityColor))
        }
    }
}
