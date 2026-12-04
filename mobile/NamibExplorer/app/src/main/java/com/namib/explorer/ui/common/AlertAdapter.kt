package com.namib.explorer.ui.common

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import com.namib.explorer.R
import com.namib.explorer.data.models.MissionAlert
import com.namib.explorer.databinding.ItemAlertBinding

class AlertAdapter(
    private val onAcknowledge: (MissionAlert) -> Unit
) : RecyclerView.Adapter<AlertAdapter.AlertViewHolder>() {
    private var items: List<MissionAlert> = emptyList()

    fun submitList(newItems: List<MissionAlert>) {
        // Re-collected every poll tick; an unchanged list must not rebind.
        if (items == newItems) return
        items = newItems
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): AlertViewHolder {
        val binding = ItemAlertBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return AlertViewHolder(binding)
    }

    override fun onBindViewHolder(holder: AlertViewHolder, position: Int) = holder.bind(items[position])
    override fun getItemCount(): Int = items.size

    inner class AlertViewHolder(private val binding: ItemAlertBinding) : RecyclerView.ViewHolder(binding.root) {
        fun bind(item: MissionAlert) {
            binding.alertSeverity.text = item.severity
            binding.alertSource.text = item.source
            binding.alertMessage.text = item.message
            binding.alertTime.text = item.time
            binding.alertAcknowledge.text = if (item.acknowledged) "ACKNOWLEDGED" else "ACK"
            binding.alertAcknowledge.isEnabled = !item.acknowledged
            binding.alertAcknowledge.setOnClickListener { onAcknowledge(item) }
            val color = when (item.severity) {
                "CRITICAL" -> R.color.red_500
                "WATCH" -> R.color.amber_500
                else -> R.color.sky_400
            }
            binding.alertSeverity.setTextColor(binding.root.context.getColor(color))
        }
    }
}
